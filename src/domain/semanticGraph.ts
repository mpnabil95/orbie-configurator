import type { Anchor, CatalogProjection, Diagnostic, Product } from './controlledData';
import { IDENTITY_ROTATION_OFFSET, type SemanticDesignState, type SemanticDiagnostic, type SemanticReasonCode } from './semanticState';
import { validateSavedDesignV3Structure } from './validateControlledData';

export const MAX_INSTANCES = 32;
export const MAX_DEPTH = 12;
export const LARGE_RING = 'connector-01-jump-ring-10mm';
export const SMALL_RING = 'connector-01-jump-ring-6mm';

export function isJumpRing(id: string) {
  return id === LARGE_RING || id === SMALL_RING;
}

export function requiresBridge(parent: Product, anchor: Anchor, child: Product) {
  return child.role === 'charm' && outputAnchor(parent,anchor) &&
    (anchor.anchorRole === 'decorative-slot' || parent.id === 'connector-03-split-ring' ||
      parent.id === 'connector-02-figure-8');
}

export function permitsChild(parent: Product, childId: string) {
  return childId !== SMALL_RING || !['base-01-star-ring','base-02-round-spring-ring',
    'base-03-heart-carabiner'].includes(parent.id);
}

const lastMetalSideSlot: Readonly<Record<string, number>> = {
  'chain-01-metal-extender-4link': 4,
  'chain-01-metal-extender-50mm': 14,
  'chain-01-metal-extender-70mm': 19,
};

const resinVisuals: Readonly<Record<string, readonly string[]>> = {
  'charm-lichera-letter-k': ['lichera-mystic-veil', 'lichera-violet-allure'],
  'charm-lichera-letter-o': ['lichera-dreamy-cloud'],
  'charm-lichera-letter-f': ['lichera-dark-galaxy'],
};

export function isLicheraResin(productId: string): boolean {
  return Object.hasOwn(resinVisuals, productId);
}

export function requiresResinSiblingBridge(state: SemanticDesignState, parentInstanceId: string,
  parentProductId: string, portId: string, childProductId: string): boolean {
  if (parentProductId !== LARGE_RING || !isLicheraResin(childProductId)) return false;
  const siblingPort = portId === 'outer' ? 'outer-2' : portId === 'outer-2' ? 'outer' : undefined;
  const sibling = state.attachments.find(edge => edge.parentInstance === parentInstanceId && edge.parentAnchor === siblingPort);
  const productId = sibling && state.instances.find(instance => instance.id === sibling.childInstance)?.productId;
  return productId !== undefined && isLicheraResin(productId);
}

// On metal links with a following link, the resin bodies need the longer
// reach. Plastic clearance depends on the side and the selected resin visual.
export function requiresLargeBridge(parentId: string, anchorId: string, childId: string, colorId: string) {
  if (!resinVisuals[childId]?.includes(colorId)) return false;
  const lastMetalSlot = lastMetalSideSlot[parentId];
  if (lastMetalSlot !== undefined) {
    const slot = /^link-(\d{2})$/.exec(anchorId);
    return !!slot && Number(slot[1]) >= 1 && Number(slot[1]) < lastMetalSlot;
  }
  if (parentId !== 'chain-02-plastic-oval') return false;
  if (/^link-0[12]-(left|right)$/.test(anchorId)) return true;
  if (anchorId === 'link-03-left') return colorId !== 'lichera-violet-allure';
  if (anchorId === 'link-03-right') return colorId === 'lichera-dreamy-cloud' || colorId === 'lichera-dark-galaxy';
  return false;
}

export function bridgeFor(parentId: string, productId: string, manual?: string, largeRequired = false) {
  if (largeRequired) return manual === undefined || manual === LARGE_RING ? LARGE_RING : undefined;
  if (manual !== undefined) return isJumpRing(manual) ? manual : undefined;
  return parentId === 'instance-base' || productId === 'connector-02-figure-8' ? LARGE_RING : SMALL_RING;
}

export function canBeBase(product: Product) {
  return product.role === 'base' || product.allowedRoles?.includes('base') === true;
}

export type SemanticValidationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly errors: readonly SemanticDiagnostic[] };

export function inputAnchor(product: Product) {
  const id = { base: '', connector: 'inner', chain: 'top-end', charm: 'top-bail' }[product.role];
  return product.anchors.find(a => a.id === id);
}

export function outputAnchor(product: Product, anchor: Anchor) {
  if (anchor.connectorType !== 'ring') return false;
  switch (product.role) {
    case 'base': return anchor.id === 'lower-eye';
    case 'connector': return canBeBase(product)
      ? ['lower-eye','left-eye','right-eye'].includes(anchor.id) : anchor.id === 'outer' || (product.id === LARGE_RING && anchor.id === 'outer-2');
    case 'chain': return anchor.id === 'bottom-end' || anchor.anchorRole === 'decorative-slot';
    case 'charm': return false;
  }
}

export function allowedPair(catalog: CatalogProjection, parent: Anchor, child: Anchor) {
  return catalog.rules.some(rule => rule.allowed &&
    rule.parentConnectorType === parent.connectorType && rule.childConnectorType === child.connectorType &&
    rule.id === (child.connectorType === 'bail' ? 'RING_TO_BAIL' : 'RING_TO_RING'));
}

export function treeDepths(state: SemanticDesignState) {
  const depths = new Map([['instance-base', 0]]);
  const children = new Map<string, string[]>();
  for (const edge of state.attachments) {
    const list = children.get(edge.parentInstance) ?? [];
    list.push(edge.childInstance);
    children.set(edge.parentInstance, list);
  }
  for (const [id, depth] of depths) {
    for (const child of children.get(id) ?? []) {
      if (!depths.has(child)) depths.set(child, depth + 1);
    }
  }
  return depths;
}

export function validateSemanticDesign(state: unknown, catalog: CatalogProjection): SemanticValidationResult {
  const schema: Diagnostic[] = [];
  validateSavedDesignV3Structure(state, 'state', schema);
  if (schema.length) return { ok: false, errors: schema.map(e => ({
    ...e, code: e.code === 'WP1-IDENTITY-MISMATCH' ? 'WP2-IDENTITY-MISMATCH' : 'WP2-SCHEMA-INVALID',
  })) };
  const design = state as SemanticDesignState;
  const errors: SemanticDiagnostic[] = [];
  function add(code: SemanticReasonCode, path: string, message: string) {
    errors.push({ code, path, message });
  }
  for (const key of Object.keys(catalog.identities) as (keyof typeof catalog.identities)[]) {
    if (design[key] !== catalog.identities[key]) add('WP2-IDENTITY-MISMATCH', key, 'Catalog identity mismatch');
  }
  if (design.instances.length > MAX_INSTANCES) {
    add('WP2-INSTANCE-LIMIT', 'instances', 'Maximum 32 instances');
    return { ok: false, errors };
  }
  const products = new Map<string, Product>();
  const colors = new Map<string, string>();
  const ids = new Set<string>();
  for (const { id, productId, colorId } of design.instances) {
    if (!id.trim()) add('WP2-INVALID-INSTANCE-ID', 'instances', 'Blank instance id');
    if (ids.has(id)) add('WP2-DUPLICATE-INSTANCE-ID', 'instances', 'Duplicate id ' + id);
    ids.add(id);
    const product = catalog.products.find(p => p.id === productId);
    if (!product) {
      add('WP2-PRODUCT-NOT-FOUND', 'instances', 'Unknown product ' + productId);
      continue;
    }
    products.set(id, product);
    colors.set(id, colorId);
    if (!product.allowedColors.some(c => c.colorId === colorId)) add('WP2-COLOR-NOT-ALLOWED', id, 'Invalid color ' + colorId);
    if (id === 'instance-base' ? !canBeBase(product) : product.role === 'base') add('WP2-STRUCTURAL-INTEGRITY', id, 'Invalid base role');
  }
  if (!ids.has('instance-base')) add('WP2-STRUCTURAL-INTEGRITY', 'instances', 'Missing root');
  const used = new Map<string, Set<string>>();
  const incoming = new Set<string>();
  const attachmentsByChild = new Map(design.attachments.map(edge => [edge.childInstance,edge]));
  function occupy(id: string, port: string, path: string) {
    const ports = used.get(id) ?? new Set<string>();
    if (ports.has(port)) add('WP2-ANCHOR-OCCUPIED', path, id + '/' + port + ' is occupied');
    ports.add(port);
    used.set(id, ports);
  }
  design.attachments.forEach((edge, index) => {
    const path = 'attachments[' + index + ']';
    const { parentInstance, parentAnchor, childInstance, childAnchor } = edge;
    occupy(parentInstance, parentAnchor, path);
    occupy(childInstance, childAnchor, path);
    if (incoming.has(childInstance) || childInstance === 'instance-base') {
      add('WP2-ORPHAN-OR-CYCLE', path, 'Invalid incoming edge');
    }
    incoming.add(childInstance);
    const parent = products.get(parentInstance);
    const child = products.get(childInstance);
    if (!parent || !child) {
      add('WP2-INSTANCE-NOT-FOUND', path, 'Unresolved endpoint');
      return;
    }
    const from = parent.anchors.find(a => a.id === parentAnchor);
    const to = child.anchors.find(a => a.id === childAnchor);
    if (!from || !to) {
      add('WP2-ANCHOR-NOT-FOUND', path, 'Unknown anchor');
      return;
    }
    if (!outputAnchor(parent, from) || inputAnchor(child) !== to) {
      add('WP2-STRUCTURAL-INTEGRITY', path, 'Invalid port direction');
    }
    const bridgeEdge = attachmentsByChild.get(parentInstance);
    const grandparent = bridgeEdge && products.get(bridgeEdge.parentInstance);
    const undersized = parent.id === SMALL_RING && grandparent && bridgeEdge &&
      requiresLargeBridge(grandparent.id,bridgeEdge.parentAnchor,child.id,colors.get(childInstance)!);
    if (requiresResinSiblingBridge(design, parentInstance, parent.id, parentAnchor, child.id)) {
      add('WP2-RULE-NOT-ALLOWED', path, 'Only one direct LICHÉRA resin charm per 10 mm jump ring');
    }
    if (undersized || !permitsChild(parent,child.id) || requiresBridge(parent,from,child) ||
        !allowedPair(catalog, from, to)) {
      add('WP2-RULE-NOT-ALLOWED', path, 'Incompatible ports');
    }
    if (child.role !== 'charm' && edge.rotationOffset.some((v,i) => v !== IDENTITY_ROTATION_OFFSET[i])) {
      add('WP2-STRUCTURAL-INTEGRITY', path, 'Structural rotation must be identity');
    }
  });
  const depths = treeDepths(design);
  for (const id of ids) {
    if (!depths.has(id) || (id !== 'instance-base' && !incoming.has(id))) {
      add('WP2-ORPHAN-OR-CYCLE', id, 'Unreachable or missing parent');
    }
    if ((depths.get(id) ?? 0) > MAX_DEPTH) add('WP2-DEPTH-LIMIT', id, 'Maximum depth 12');
  }
  return errors.length ? { ok: false, errors } : { ok: true };
}
