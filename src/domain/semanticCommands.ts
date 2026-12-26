/**
 * Atomic pure semantic commands (WP-2).
 * Each command builds a candidate state, validates all invariants, then
 * commits one deeply frozen nextState. Failures never mutate input state.
 */
import type { CatalogProjection, Product } from './controlledData';
import { deepFreeze } from './catalogProjection';
import { evaluateChainOccupancy, firstChainId, listAvailableAnchors } from './occupancy';
import { allowedPair, inputAnchor, bridgeFor, isJumpRing, canBeBase, requiresBridge, requiresLargeBridge, requiresResinSiblingBridge, MAX_DEPTH, MAX_INSTANCES, outputAnchor, treeDepths, validateSemanticDesign } from './semanticGraph';
import {
  cloneDesignState,
  commandFailure,
  IDENTITY_ROTATION_OFFSET,
  type CommandFailure,
  type CommandResult,
  type SemanticDesignState,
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
  readonly instanceId?: string;
  readonly targetProductId: string;
  readonly targetColorId?: string;
}

export interface SwapCharmRequest {
  readonly instanceId: string;
  readonly productId: string;
  readonly colorId?: string;
}

export interface SetInstanceColorRequest {
  readonly instanceId: string;
  readonly targetColorId: string;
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

export interface AttachComponentRequest extends AddDecorativeCharmRequest {
  readonly parentInstanceId: string;
  readonly parentAnchorId: string;
  readonly bridgeProductId?: string;
  readonly bridgeWithConnector?: boolean;
}

export function attachComponent(state: SemanticDesignState, catalog: CatalogProjection, request: AttachComponentRequest):
  CommandResult<AddDecorativeCharmExtra & { readonly bridgeInstanceId?: string }> {
  const invalid = buildCandidateFailure(state, catalog);
  if (invalid) return invalid;
  const { parentInstanceId, parentAnchorId, productId, createInstanceId } = request;
  const target = findProduct(catalog, productId);
  if (!target) return commandFailure('WP2-PRODUCT-NOT-FOUND', productId);
  if (target.role === 'base') return commandFailure('WP2-INVALID-PRODUCT-ROLE', productId);
  const parent = state.instances.find(i => i.id === parentInstanceId);
  if (!parent) return commandFailure('WP2-INSTANCE-NOT-FOUND', parentInstanceId);
  const source = findProduct(catalog, parent.productId)!;
  let port = source.anchors.find(a => a.id === parentAnchorId);
  if (!port) return commandFailure('WP2-ANCHOR-NOT-FOUND', parentAnchorId);
  if (!outputAnchor(source, port)) return commandFailure('WP2-STRUCTURAL-INTEGRITY', parentAnchorId);
  if (state.attachments.some(e => e.parentInstance === parentInstanceId && e.parentAnchor === parentAnchorId)) {
    return commandFailure('WP2-ANCHOR-OCCUPIED', parentAnchorId);
  }
  if (!request.bridgeWithConnector && requiresResinSiblingBridge(state,parentInstanceId,source.id,port.id,target.id)) {
    return commandFailure('WP2-RULE-NOT-ALLOWED','Only one direct LICHÉRA resin charm per 10 mm jump ring');
  }
  if (!request.bridgeWithConnector && requiresBridge(source,port,target)) {
    return commandFailure('WP2-RULE-NOT-ALLOWED','This attachment point requires a jump-ring bridge for this charm');
  }
  const colorId = request.colorId ?? target.defaultColorId;
  if (!isColorAllowed(target, colorId)) return commandFailure('WP2-COLOR-NOT-ALLOWED', colorId);
  const components = [target];
  if (request.bridgeWithConnector) {
    const largeRequired = requiresLargeBridge(source.id,parentAnchorId,productId);
    const ringId = bridgeFor(parentInstanceId,source.id,request.bridgeProductId,largeRequired);
    if (!ringId) return commandFailure('WP2-INVALID-PRODUCT-ROLE','Invalid bridge for this joint');
    const ring = findProduct(catalog, ringId);
    if (!ring) return commandFailure('WP2-PRODUCT-NOT-FOUND', ringId);
    components.unshift(ring);
  }
  if (state.instances.length + components.length > MAX_INSTANCES) return commandFailure('WP2-INSTANCE-LIMIT', 'Maximum 32 instances');
  if (treeDepths(state).get(parentInstanceId)! + components.length > MAX_DEPTH) {
    return commandFailure('WP2-DEPTH-LIMIT', 'Maximum depth 12');
  }
  const clone = cloneDesignState(state);
  const instances = [...clone.instances];
  const attachments = [...clone.attachments];
  let parentInstance = parentInstanceId;
  let bridgeInstanceId: string | undefined;
  for (const [index, product] of components.entries()) {
    if (!product.selectable) return commandFailure('WP2-PRODUCT-NOT-SELECTABLE', product.id);
    const input = inputAnchor(product);
    if (!port || !input) return commandFailure('WP2-ANCHOR-NOT-FOUND', product.id);
    if (!allowedPair(catalog, port, input)) return commandFailure('WP2-RULE-NOT-ALLOWED', product.id);
    const ids = instances.map(i => i.id);
    const id = createInstanceId(Object.freeze(ids));
    if (typeof id !== 'string' || !id.trim()) return commandFailure('WP2-INVALID-INSTANCE-ID', 'Blank id');
    if (ids.includes(id)) return commandFailure('WP2-DUPLICATE-INSTANCE-ID', id);
    const bridge = index < components.length - 1;
    instances.push({ id, productId: product.id, colorId: bridge ? product.defaultColorId : colorId });
    attachments.push({ parentInstance, parentAnchor: port.id, childInstance: id, childAnchor: input.id,
      rotationOffset: [...IDENTITY_ROTATION_OFFSET] });
    parentInstance = id;
    if (bridge) {
      bridgeInstanceId = id;
      port = product.anchors.find(a => a.id === 'outer');
    }
  }
  const candidate = { ...clone, instances, attachments };
  const failure = buildCandidateFailure(candidate, catalog);
  if (failure) return failure;
  return { ok: true, nextState: deepFreeze(candidate), affectedInstanceId: parentInstance,
    selectedAnchorId: parentAnchorId, ...(bridgeInstanceId ? { bridgeInstanceId } : {}) };
}

export function addDecorativeCharm(state: SemanticDesignState, catalog: CatalogProjection,
  request: AddDecorativeCharmRequest): CommandResult<AddDecorativeCharmExtra> {
  const product = findProduct(catalog, request.productId);
  if (!product) return commandFailure('WP2-PRODUCT-NOT-FOUND', request.productId);
  if (product.role !== 'charm') return commandFailure('WP2-INVALID-PRODUCT-ROLE', product.id);
  const invalid = buildCandidateFailure(state, catalog);
  if (invalid) return invalid;
  if (!product.selectable) return commandFailure('WP2-PRODUCT-NOT-SELECTABLE', product.id);
  if (request.colorId && !isColorAllowed(product, request.colorId)) return commandFailure('WP2-COLOR-NOT-ALLOWED', request.colorId);
  const chain = firstChainId(state, catalog);
  const ports = listAvailableAnchors(state, catalog, product.id, undefined, request.colorId);
  if (chain) {
    const bottom = state.attachments.find(edge => edge.parentInstance === chain && edge.parentAnchor === 'bottom-end')?.childInstance;
    const ring = state.instances.find(instance => instance.id === bottom);
    const port = ring && isJumpRing(ring.productId) && ports.find(option =>
      option.instanceId === bottom && option.canAttachDirectly);
    if (port) return attachComponent(state, catalog, { ...request, parentInstanceId: port.instanceId, parentAnchorId: port.anchorId });
    const result = evaluateChainOccupancy(state, catalog, chain);
    if (!result.ok) return result;
    const link = result.occupancy.availableAnchorIds[0];
    if (!link) return commandFailure('WP2-NO-AVAILABLE-ANCHOR', chain);
    return attachComponent(state, catalog, { ...request, parentInstanceId: chain, parentAnchorId: link, bridgeWithConnector: true });
  }
  const port = ports.find(option => option.canAttachDirectly) ?? ports.find(option => option.canAutoBridge);
  if (!port) return commandFailure('WP2-NO-AVAILABLE-ANCHOR', 'No eligible charm port');
  return attachComponent(state, catalog, { ...request, parentInstanceId: port.instanceId,
    parentAnchorId: port.anchorId, bridgeWithConnector: !port.canAttachDirectly });
}

export function subtreeInstanceIds(state: SemanticDesignState, instanceId: string): readonly string[] {
  const ids = new Set([instanceId]);
  for (const id of ids) {
    for (const edge of state.attachments) if (edge.parentInstance === id) ids.add(edge.childInstance);
  }
  return Object.freeze([...ids]);
}

export function removeComponent(state: SemanticDesignState, catalog: CatalogProjection,
  request: RemoveDecorativeCharmRequest & { readonly cascadeSubtree?: boolean }):
  CommandResult<{ readonly removedInstanceIds: readonly string[]; readonly descendantCount: number }> {
  const { instanceId } = request;
  if (instanceId === 'instance-base') return commandFailure('WP2-STRUCTURAL-REMOVE-FORBIDDEN', instanceId);
  if (!state.instances.some(i => i.id === instanceId)) return commandFailure('WP2-INSTANCE-NOT-FOUND', instanceId);
  if (request.cascadeSubtree !== true && state.attachments.some(e => e.parentInstance === instanceId)) {
    return commandFailure('WP2-DEPENDENT-ATTACHMENTS', instanceId);
  }
  const invalid = buildCandidateFailure(state, catalog);
  if (invalid) return invalid;
  const removedInstanceIds = subtreeInstanceIds(state, instanceId);
  const removed = new Set(removedInstanceIds);
  const clone = cloneDesignState(state);
  const candidate = { ...clone, instances: clone.instances.filter(i => !removed.has(i.id)),
    attachments: clone.attachments.filter(e => !removed.has(e.childInstance)) };
  const failure = buildCandidateFailure(candidate, catalog);
  if (failure) return failure;
  return { ok: true, nextState: deepFreeze(candidate), affectedInstanceId: instanceId, removedInstanceIds, descendantCount: removedInstanceIds.length - 1 };
}

export function removeDecorativeCharm(state: SemanticDesignState, catalog: CatalogProjection,
  { instanceId }: RemoveDecorativeCharmRequest): CommandResult {
  const instance = state.instances.find(i => i.id === instanceId);
  if (instance && findProduct(catalog, instance.productId)?.role !== 'charm') {
    return commandFailure('WP2-STRUCTURAL-REMOVE-FORBIDDEN', instanceId);
  }
  const result = removeComponent(state, catalog, { instanceId });
  return result.ok ? { ok: true, nextState: result.nextState, affectedInstanceId: instanceId } : result;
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
  if (!canBeBase(targetProduct)) {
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

  const chainInstanceId = request.instanceId ?? firstChainId(state, catalog);
  const chainInstance = state.instances.find((instance) => instance.id === chainInstanceId);
  if (!chainInstance || chainInstanceId === undefined) {
    return commandFailure('WP2-INSTANCE-NOT-FOUND', `Missing structural instance ${chainInstanceId}`);
  }
  const currentChainProduct = findProduct(catalog, chainInstance.productId);
  if (!currentChainProduct) {
    return commandFailure('WP2-PRODUCT-NOT-FOUND', `Unknown active chain product "${chainInstance.productId}"`);
  }

  if (currentChainProduct.role !== 'chain') return commandFailure('WP2-INVALID-PRODUCT-ROLE', chainInstanceId);
  const resolvedColor = resolveTargetColor(targetProduct, chainInstance.colorId, request.targetColorId);
  if (!resolvedColor.ok) return resolvedColor;

  const currentSlotIds = currentChainProduct.anchors
    .filter(anchor => anchor.anchorRole === 'decorative-slot')
    .map(anchor => anchor.id);
  const decorativeEntries = state.attachments
    .map((attachment, index) => ({ attachment, index }))
    .filter(
      ({ attachment }) =>
        attachment.parentInstance === chainInstanceId && currentSlotIds.includes(attachment.parentAnchor),
    )
    .sort((left, right) => currentSlotIds.indexOf(left.attachment.parentAnchor) -
      currentSlotIds.indexOf(right.attachment.parentAnchor));

  const targetSlotIds = targetProduct.anchors
    .filter((anchor) => anchor.anchorRole === 'decorative-slot')
    .map((anchor) => anchor.id);

  if (decorativeEntries.length > targetSlotIds.length) {
    return commandFailure(
      'WP2-CHAIN-CAPACITY-EXCEEDED',
      `Active decorative charms (${decorativeEntries.length}) exceed target chain capacity (${targetSlotIds.length})`,
    );
  }

  const remap = new Map<number, string>();
  const occupied = new Set(decorativeEntries.map(entry => entry.attachment.parentAnchor));
  const free = targetSlotIds.filter(id => !occupied.has(id));
  for (const entry of decorativeEntries) {
    if (!targetSlotIds.includes(entry.attachment.parentAnchor)) remap.set(entry.index, free.shift()!);
  }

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

export function swapCharm(
  state: SemanticDesignState,
  catalog: CatalogProjection,
  request: SwapCharmRequest,
): CommandResult {
  const instance = state.instances.find(candidate => candidate.id === request.instanceId);
  if (!instance) {
    return commandFailure('WP2-INSTANCE-NOT-FOUND', `Unknown instance "${request.instanceId}"`);
  }
  const currentProduct = findProduct(catalog, instance.productId);
  if (!currentProduct) {
    return commandFailure('WP2-PRODUCT-NOT-FOUND', `Unknown productId "${instance.productId}"`);
  }
  if (currentProduct.role !== 'charm') {
    return commandFailure('WP2-INVALID-PRODUCT-ROLE', `Instance ${request.instanceId} is not a charm`);
  }
  const targetProduct = findProduct(catalog, request.productId);
  if (!targetProduct) {
    return commandFailure('WP2-PRODUCT-NOT-FOUND', `Unknown productId "${request.productId}"`);
  }
  if (targetProduct.role !== 'charm') {
    return commandFailure('WP2-INVALID-PRODUCT-ROLE', `Product ${targetProduct.id} is not a charm product`);
  }
  if (!targetProduct.selectable) {
    return commandFailure('WP2-PRODUCT-NOT-SELECTABLE', `Product ${targetProduct.id} is not customer-selectable`);
  }
  const resolvedColor = resolveTargetColor(targetProduct, instance.colorId, request.colorId);
  if (!resolvedColor.ok) return resolvedColor;

  const cloned = cloneDesignState(state);
  const candidate: SemanticDesignState = {
    ...cloned,
    instances: cloned.instances.map(candidate =>
      candidate.id === request.instanceId
        ? { ...candidate, productId: targetProduct.id, colorId: resolvedColor.colorId }
        : candidate,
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
