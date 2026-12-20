/**
 * Five atomic pure semantic commands (WP-2).
 * Each command builds a candidate state, validates all invariants, then
 * commits one deeply frozen nextState. Failures never mutate input state.
 */
import type { CatalogProjection, Product } from './controlledData';
import { deepFreeze } from './catalogProjection';
import { evaluateChainOccupancy } from './occupancy';
import { validateSemanticDesign } from './semanticGraph';
import {
  cloneDesignState,
  commandFailure,
  IDENTITY_ROTATION_OFFSET,
  type CommandFailure,
  type CommandResult,
  type SemanticDesignState,
  type SemanticInstance,
} from './semanticState';

export type InstanceIdFactory = (existingInstanceIds: readonly string[]) => string;

export interface AddDecorativeCharmRequest {
  readonly productId: string;
  readonly colorId?: string;
  readonly createInstanceId: InstanceIdFactory;
}

export interface AddDecorativeCharmExtra {
  readonly selectedAnchorId: string;
}

export interface RemoveDecorativeCharmRequest {
  readonly instanceId: string;
}

export interface SwapBaseRequest {
  readonly targetProductId: string;
  readonly targetColorId?: string;
}

export interface SwapChainRequest {
  readonly targetProductId: string;
  readonly targetColorId?: string;
}

export interface SetInstanceColorRequest {
  readonly instanceId: string;
  readonly targetColorId: string;
}

function compareStrings(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function findProduct(catalog: CatalogProjection, productId: string): Product | undefined {
  return catalog.products.find((product) => product.id === productId);
}

function isColorAllowed(product: Product, colorId: string): boolean {
  return product.allowedColors.some((color) => color.colorId === colorId);
}

function buildCandidateFailure(candidate: SemanticDesignState, catalog: CatalogProjection): CommandFailure | undefined {
  const validation = validateSemanticDesign(candidate, catalog);
  if (validation.ok) return undefined;
  const first = validation.errors[0];
  return commandFailure(first?.code ?? 'WP2-SCHEMA-INVALID', first?.message ?? 'Candidate state failed validation');
}

function resolveTargetColor(
  targetProduct: Product,
  currentColorId: string | undefined,
  explicitTargetColorId: string | undefined,
): { readonly ok: true; readonly colorId: string } | CommandFailure {
  if (explicitTargetColorId !== undefined) {
    if (isColorAllowed(targetProduct, explicitTargetColorId)) {
      return { ok: true, colorId: explicitTargetColorId };
    }
    return commandFailure(
      'WP2-COLOR-NOT-ALLOWED',
      `colorId "${explicitTargetColorId}" is not allowed for ${targetProduct.id}`,
    );
  }
  if (currentColorId !== undefined && isColorAllowed(targetProduct, currentColorId)) {
    return { ok: true, colorId: currentColorId };
  }
  if (isColorAllowed(targetProduct, targetProduct.defaultColorId)) {
    return { ok: true, colorId: targetProduct.defaultColorId };
  }
  return commandFailure('WP2-COLOR-NOT-ALLOWED', `No allowed color is available for ${targetProduct.id}`);
}

export function addDecorativeCharm(
  state: SemanticDesignState,
  catalog: CatalogProjection,
  request: AddDecorativeCharmRequest,
): CommandResult<AddDecorativeCharmExtra> {
  const product = findProduct(catalog, request.productId);
  if (!product) {
    return commandFailure('WP2-PRODUCT-NOT-FOUND', `Unknown productId "${request.productId}"`);
  }
  if (product.role !== 'charm' || !catalog.decorativePlacementPolicy.decorativeProductIds.includes(product.id)) {
    return commandFailure('WP2-INVALID-PRODUCT-ROLE', `Product ${product.id} is not a decorative charm`);
  }
  if (!product.selectable) {
    return commandFailure('WP2-PRODUCT-NOT-SELECTABLE', `Product ${product.id} is not customer-selectable`);
  }

  const colorId = request.colorId !== undefined ? request.colorId : product.defaultColorId;
  if (!isColorAllowed(product, colorId)) {
    return commandFailure('WP2-COLOR-NOT-ALLOWED', `colorId "${colorId}" is not allowed for ${product.id}`);
  }

  const occupancyResult = evaluateChainOccupancy(state, catalog);
  if (!occupancyResult.ok) return occupancyResult;
  const selectedAnchorId = occupancyResult.occupancy.availableAnchorIds[0];
  if (selectedAnchorId === undefined) {
    return commandFailure(
      'WP2-NO-AVAILABLE-ANCHOR',
      `No available decorative anchor on active chain ${occupancyResult.occupancy.chainProductId}`,
    );
  }

  const chainProduct = findProduct(catalog, occupancyResult.occupancy.chainProductId);
  const chainAnchor = chainProduct?.anchors.find((anchor) => anchor.id === selectedAnchorId);
  const childAnchorId = catalog.decorativePlacementPolicy.decorativeSideAnchorId;
  const childAnchor = product.anchors.find((anchor) => anchor.id === childAnchorId);
  if (!chainAnchor) {
    return commandFailure('WP2-ANCHOR-NOT-FOUND', `Unknown active chain anchor ${selectedAnchorId}`);
  }
  if (!childAnchor) {
    return commandFailure('WP2-ANCHOR-NOT-FOUND', `Charm ${product.id} lacks required anchor ${childAnchorId}`);
  }
  const rule = catalog.rules.find(
    (candidate) =>
      candidate.allowed === true &&
      candidate.parentConnectorType === chainAnchor.connectorType &&
      candidate.childConnectorType === childAnchor.connectorType,
  );
  if (!rule) {
    return commandFailure(
      'WP2-RULE-NOT-ALLOWED',
      `No allowed fixture rule permits ${chainAnchor.connectorType} -> ${childAnchor.connectorType}`,
    );
  }

  const existingInstanceIds = state.instances.map((instance) => instance.id);
  const newInstanceId = request.createInstanceId(existingInstanceIds);
  if (typeof newInstanceId !== 'string' || newInstanceId.trim().length === 0) {
    return commandFailure('WP2-INVALID-INSTANCE-ID', 'Injected instance id must be a non-empty string');
  }
  if (existingInstanceIds.includes(newInstanceId)) {
    return commandFailure('WP2-DUPLICATE-INSTANCE-ID', `Injected instance id "${newInstanceId}" already exists`);
  }

  const newInstance: SemanticInstance = {
    id: newInstanceId,
    productId: product.id,
    colorId,
  };
  const cloned = cloneDesignState(state);
  const candidate: SemanticDesignState = {
    ...cloned,
    instances: [...cloned.instances, newInstance],
    attachments: [
      ...cloned.attachments,
      {
        parentInstance: occupancyResult.occupancy.chainInstanceId,
        parentAnchor: selectedAnchorId,
        childInstance: newInstanceId,
        childAnchor: childAnchorId,
        rotationOffset: [...IDENTITY_ROTATION_OFFSET],
      },
    ],
  };

  const failure = buildCandidateFailure(candidate, catalog);
  if (failure) return failure;

  return {
    ok: true,
    nextState: deepFreeze(candidate),
    affectedInstanceId: newInstanceId,
    selectedAnchorId,
  };
}

export function removeDecorativeCharm(
  state: SemanticDesignState,
  catalog: CatalogProjection,
  request: RemoveDecorativeCharmRequest,
): CommandResult {
  const instance = state.instances.find((candidate) => candidate.id === request.instanceId);
  if (!instance) {
    return commandFailure('WP2-INSTANCE-NOT-FOUND', `Unknown instance "${request.instanceId}"`);
  }
  const product = findProduct(catalog, instance.productId);
  if (!product) {
    return commandFailure('WP2-PRODUCT-NOT-FOUND', `Unknown productId "${instance.productId}"`);
  }
  if (product.role === 'base' || product.role === 'connector' || product.role === 'chain') {
    return commandFailure(
      'WP2-STRUCTURAL-REMOVE-FORBIDDEN',
      `Instance ${request.instanceId} is a structural ${product.role} and cannot be removed`,
    );
  }
  if (state.attachments.some((attachment) => attachment.parentInstance === request.instanceId)) {
    return commandFailure(
      'WP2-DEPENDENT-ATTACHMENTS',
      `Instance ${request.instanceId} has dependent child attachments; cascade removal is forbidden`,
    );
  }

  const cloned = cloneDesignState(state);
  const candidate: SemanticDesignState = {
    ...cloned,
    instances: cloned.instances.filter((candidate) => candidate.id !== request.instanceId),
    attachments: cloned.attachments.filter((attachment) => attachment.childInstance !== request.instanceId),
  };

  const failure = buildCandidateFailure(candidate, catalog);
  if (failure) return failure;

  return {
    ok: true,
    nextState: deepFreeze(candidate),
    affectedInstanceId: request.instanceId,
  };
}

export function swapBase(
  state: SemanticDesignState,
  catalog: CatalogProjection,
  request: SwapBaseRequest,
): CommandResult {
  const targetProduct = findProduct(catalog, request.targetProductId);
  if (!targetProduct) {
    return commandFailure('WP2-PRODUCT-NOT-FOUND', `Unknown productId "${request.targetProductId}"`);
  }
  if (targetProduct.role !== 'base') {
    return commandFailure('WP2-INVALID-PRODUCT-ROLE', `Product ${targetProduct.id} is not a base product`);
  }
  if (!targetProduct.selectable) {
    return commandFailure('WP2-PRODUCT-NOT-SELECTABLE', `Product ${targetProduct.id} is not customer-selectable`);
  }

  const baseInstanceId = 'instance-base';
  const baseInstance = state.instances.find((instance) => instance.id === baseInstanceId);
  if (!baseInstance) {
    return commandFailure('WP2-INSTANCE-NOT-FOUND', `Missing structural instance ${baseInstanceId}`);
  }

  const resolvedColor = resolveTargetColor(targetProduct, baseInstance.colorId, request.targetColorId);
  if (!resolvedColor.ok) return resolvedColor;

  const cloned = cloneDesignState(state);
  const candidate: SemanticDesignState = {
    ...cloned,
    instances: cloned.instances.map((instance) =>
      instance.id === baseInstanceId
        ? { ...instance, productId: targetProduct.id, colorId: resolvedColor.colorId }
        : instance,
    ),
  };

  const failure = buildCandidateFailure(candidate, catalog);
  if (failure) return failure;

  return {
    ok: true,
    nextState: deepFreeze(candidate),
    affectedInstanceId: baseInstanceId,
  };
}

export function swapChain(
  state: SemanticDesignState,
  catalog: CatalogProjection,
  request: SwapChainRequest,
): CommandResult {
  const targetProduct = findProduct(catalog, request.targetProductId);
  if (!targetProduct) {
    return commandFailure('WP2-PRODUCT-NOT-FOUND', `Unknown productId "${request.targetProductId}"`);
  }
  if (targetProduct.role !== 'chain') {
    return commandFailure('WP2-INVALID-PRODUCT-ROLE', `Product ${targetProduct.id} is not a chain product`);
  }
  if (!targetProduct.selectable) {
    return commandFailure('WP2-PRODUCT-NOT-SELECTABLE', `Product ${targetProduct.id} is not customer-selectable`);
  }

  const chainInstanceId = catalog.decorativePlacementPolicy.targetInstanceId;
  const chainInstance = state.instances.find((instance) => instance.id === chainInstanceId);
  if (!chainInstance) {
    return commandFailure('WP2-INSTANCE-NOT-FOUND', `Missing structural instance ${chainInstanceId}`);
  }
  const currentChainProduct = findProduct(catalog, chainInstance.productId);
  if (!currentChainProduct) {
    return commandFailure('WP2-PRODUCT-NOT-FOUND', `Unknown active chain product "${chainInstance.productId}"`);
  }

  const resolvedColor = resolveTargetColor(targetProduct, chainInstance.colorId, request.targetColorId);
  if (!resolvedColor.ok) return resolvedColor;

  const currentSlotIds = new Set(
    currentChainProduct.anchors
      .filter((anchor) => anchor.anchorRole === 'decorative-slot')
      .map((anchor) => anchor.id),
  );
  const decorativeEntries = state.attachments
    .map((attachment, index) => ({ attachment, index }))
    .filter(
      ({ attachment }) =>
        attachment.parentInstance === chainInstanceId && currentSlotIds.has(attachment.parentAnchor),
    )
    .sort((left, right) => {
      const anchorOrder = compareStrings(left.attachment.parentAnchor, right.attachment.parentAnchor);
      return anchorOrder !== 0
        ? anchorOrder
        : compareStrings(left.attachment.childInstance, right.attachment.childInstance);
    });

  const targetSlotIds = targetProduct.anchors
    .filter((anchor) => anchor.anchorRole === 'decorative-slot')
    .map((anchor) => anchor.id)
    .sort(compareStrings);

  if (decorativeEntries.length > targetSlotIds.length) {
    return commandFailure(
      'WP2-CHAIN-CAPACITY-EXCEEDED',
      `Active decorative charms (${decorativeEntries.length}) exceed target chain capacity (${targetSlotIds.length})`,
    );
  }

  const remap = new Map<number, string>();
  decorativeEntries.forEach((entry, position) => {
    const targetAnchor = targetSlotIds[position];
    if (targetAnchor !== undefined) remap.set(entry.index, targetAnchor);
  });

  const cloned = cloneDesignState(state);
  const candidate: SemanticDesignState = {
    ...cloned,
    instances: cloned.instances.map((instance) =>
      instance.id === chainInstanceId
        ? { ...instance, productId: targetProduct.id, colorId: resolvedColor.colorId }
        : instance,
    ),
    attachments: cloned.attachments.map((attachment, index) => {
      const mappedAnchor = remap.get(index);
      return mappedAnchor === undefined ? attachment : { ...attachment, parentAnchor: mappedAnchor };
    }),
  };

  const failure = buildCandidateFailure(candidate, catalog);
  if (failure) return failure;

  return {
    ok: true,
    nextState: deepFreeze(candidate),
    affectedInstanceId: chainInstanceId,
  };
}

export function setInstanceColor(
  state: SemanticDesignState,
  catalog: CatalogProjection,
  request: SetInstanceColorRequest,
): CommandResult {
  const instance = state.instances.find((candidate) => candidate.id === request.instanceId);
  if (!instance) {
    return commandFailure('WP2-INSTANCE-NOT-FOUND', `Unknown instance "${request.instanceId}"`);
  }
  const product = findProduct(catalog, instance.productId);
  if (!product) {
    return commandFailure('WP2-PRODUCT-NOT-FOUND', `Unknown productId "${instance.productId}"`);
  }
  if (!isColorAllowed(product, request.targetColorId)) {
    return commandFailure(
      'WP2-COLOR-NOT-ALLOWED',
      `colorId "${request.targetColorId}" is not allowed for ${product.id}`,
    );
  }

  const cloned = cloneDesignState(state);
  const candidate: SemanticDesignState = {
    ...cloned,
    instances: cloned.instances.map((candidate) =>
      candidate.id === request.instanceId ? { ...candidate, colorId: request.targetColorId } : candidate,
    ),
  };

  const failure = buildCandidateFailure(candidate, catalog);
  if (failure) return failure;

  return {
    ok: true,
    nextState: deepFreeze(candidate),
    affectedInstanceId: request.instanceId,
  };
}
