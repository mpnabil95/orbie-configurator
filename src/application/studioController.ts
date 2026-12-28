import {
  commitDesign, createDesignHistory, reconcileSelection, redoDesign, undoDesign,
  type DesignHistory,
} from '../app/designHistory';
import type { CatalogProjection, ProductRole, ValidatedReferenceContext } from '../domain/controlledData';
import { evaluateDemonstratorScope, evaluateFixtureCompatibility, type DemonstratorCapability,
  type DemonstratorScopeEvaluation, type FixtureCompatibilityEvaluation } from '../domain/d08Compatibility';
import { evaluateChainOccupancy, listAvailableAnchors, type AvailableAnchor } from '../domain/occupancy';
import { attachComponent, removeComponent, setInstanceColor, swapBase, swapChain, swapCharm } from '../domain/semanticCommands';
import { canBeBase, LARGE_RING, requiresBridge, requiresResinSiblingBridge, SMALL_RING } from '../domain/semanticGraph';
import type { CommandResult, SemanticDesignState, SemanticReasonCode } from '../domain/semanticState';
import { calculateSimulatedPricing } from '../domain/simulatedPricing';

type StudioAvailability = Readonly<Record<string, {
  readonly archived: boolean;
  readonly archivedColorIds: readonly string[];
}>> | null;

function archivedProduct(availability: StudioAvailability, productId: string): boolean {
  return availability?.[productId]?.archived ?? false;
}

function archivedColor(availability: StudioAvailability, productId: string, colorId: string): boolean {
  return availability?.[productId]?.archivedColorIds.includes(colorId) ?? false;
}

export type StudioRoleTab = ProductRole;
export type StudioPort = Pick<AvailableAnchor, 'instanceId' | 'anchorId'>;
export type BridgeSize = 'auto' | '10mm' | '6mm';
const bridgeIds = { auto: undefined, '10mm': LARGE_RING, '6mm': SMALL_RING } as const;

export type StudioNotice =
  | { readonly category: 'command-failure'; readonly reasonCode: SemanticReasonCode; readonly message: string }
  | { readonly category: 'fixture-compatibility'; readonly evaluation: FixtureCompatibilityEvaluation }
  | { readonly category: 'demonstrator-scope'; readonly evaluation: DemonstratorScopeEvaluation }
  | { readonly category: 'bridge-reset' | 'resin-sibling-bridge' | 'archived-choice' };

export interface StudioState {
  readonly history: DesignHistory;
  readonly selectedInstanceId: string | null;
  readonly port: StudioPort | null;
  readonly activeTab: StudioRoleTab;
  readonly candidate: { readonly productId: string; readonly colorId: string } | null;
  readonly bridgeSize: BridgeSize;
  readonly notice: StudioNotice | null;
}

export type StudioAction =
  | { readonly type: 'SELECT_INSTANCE'; readonly instanceId: string }
  | { readonly type: 'SELECT_PORT'; readonly port: StudioPort | null }
  | { readonly type: 'SET_ACTIVE_TAB'; readonly tab: StudioRoleTab }
  | { readonly type: 'PICK_PRODUCT'; readonly productId: string; readonly colorId?: string }
  | { readonly type: 'SET_CANDIDATE_COLOR'; readonly colorId: string }
  | { readonly type: 'SET_BRIDGE_SIZE'; readonly size: BridgeSize }
  | { readonly type: 'ATTACH'; readonly bridge: boolean }
  | { readonly type: 'SWAP_BASE' | 'SWAP_CHAIN' | 'REMOVE_LEAF' | 'UNDO' | 'REDO' }
  | { readonly type: 'SWAP_CHARM'; readonly productId?: string; readonly colorId?: string; readonly instanceId?: string }
  | { readonly type: 'REMOVE_COMPONENT'; readonly instanceId: string; readonly cascadeSubtree: boolean }
  | { readonly type: 'SET_INSTANCE_COLOR'; readonly colorId: string }
  | { readonly type: 'SHOW_UNSUPPORTED_SCOPE'; readonly capability: DemonstratorCapability }
  | { readonly type: 'CHECK_SELECTED_COMPATIBILITY' | 'DISMISS_NOTICE' };

export function createStudioState(context: ValidatedReferenceContext, design: SemanticDesignState = context.starter): StudioState {
  return {
    history: createDesignHistory(design),
    selectedInstanceId: 'instance-base',
    port: null,
    activeTab: 'base',
    candidate: null,
    bridgeSize: 'auto',
    notice: null,
  };
}

function createInstanceId(existingIds: readonly string[]): string {
  let index = 1;
  while (existingIds.includes(`instance-part-${index}`)) index++;
  return `instance-part-${index}`;
}

function matchesPort(candidate: StudioPort, port: StudioPort | null) {
  return candidate.instanceId === port?.instanceId && candidate.anchorId === port.anchorId;
}

function placement(state: StudioState, catalog: CatalogProjection) {
  const { candidate, history, port } = state;
  const product = candidate && catalog.productById[candidate.productId];
  const canBridge = product?.role === 'chain' || product?.role === 'charm';
  const available = (size: BridgeSize) => candidate && state.activeTab !== 'base' && product?.role !== 'base'
    ? listAvailableAnchors(history.present, catalog, candidate.productId, bridgeIds[size], candidate.colorId)
    : [];
  const ports = available('auto').filter(anchor => anchor.canAttachDirectly || canBridge);
  const active = ports.find(anchor => matchesPort(anchor, port));
  const bridgeAt = (size: BridgeSize) => canBridge && !!active && (size === 'auto'
    ? active.canAutoBridge
    : available(size).some(anchor => matchesPort(anchor, port) && anchor.canAutoBridge));
  const parent = active && history.present.instances.find(instance => instance.id === active.instanceId);
  const host = parent && catalog.productById[parent.productId];
  const anchor = host?.anchors.find(item => item.id === active?.anchorId);
  const resinSiblingBridge = !!(active && host && product &&
    requiresResinSiblingBridge(history.present,active.instanceId,host.id,active.anchorId,product.id));
  return {
    ports, active, canBridge, bridgeAt, resinSiblingBridge,
    requiresBridge: resinSiblingBridge || !!(host && anchor && product && requiresBridge(host, anchor, product)),
  };
}

function fixtureCompatibility(state: StudioState, catalog: CatalogProjection) {
  const design = state.history.present;
  const edge = design.attachments.find(item => item.childInstance === state.selectedInstanceId);
  const parent = design.instances.find(instance => instance.id === edge?.parentInstance);
  const child = design.instances.find(instance => instance.id === edge?.childInstance);
  return evaluateFixtureCompatibility(catalog, {
    parentProductId: parent?.productId, parentAnchorId: edge?.parentAnchor,
    childProductId: child?.productId, childAnchorId: edge?.childAnchor,
  });
}

export function selectStudioDerivedView(state: StudioState, catalog: CatalogProjection) {
  const design = state.history.present;
  const selectedInstance = design.instances.find(instance => instance.id === state.selectedInstanceId) ?? null;
  const selectedProduct = selectedInstance && catalog.productById[selectedInstance.productId];
  const candidateProduct = state.candidate && catalog.productById[state.candidate.productId];
  const options = placement(state, catalog);
  // The domain picks the ring for Auto, so ask it which one a real attachment would use.
  const automatic = state.candidate && options.active && options.bridgeAt('auto')
    ? attachComponent(design, catalog, { ...state.candidate, parentInstanceId: options.active.instanceId,
        parentAnchorId: options.active.anchorId, bridgeWithConnector: true, createInstanceId })
    : null;
  const automaticRing = automatic?.ok
    ? automatic.nextState.instances.find(instance => instance.id === automatic.bridgeInstanceId)?.productId ?? null : null;
  return {
    selectedInstance, selectedProduct, candidateProduct,
    chainOccupancies: design.instances
      .filter(instance => catalog.productById[instance.productId].role === 'chain')
      .flatMap(instance => {
        const result = evaluateChainOccupancy(design, catalog, instance.id);
        return result.ok ? [result.occupancy] : [];
      }),
    pricing: calculateSimulatedPricing(design, catalog),
    fixtureCompatibility: fixtureCompatibility(state, catalog),
    canRemove: !!selectedInstance && selectedInstance.id !== 'instance-base',
    canSwapBase: !!candidateProduct && canBeBase(candidateProduct) && state.activeTab === 'base',
    canSwapChain: candidateProduct?.role === 'chain' && selectedProduct?.role === 'chain',
    ports: options.ports,
    directAvailable: options.active?.canAttachDirectly ?? false,
    requiresBridge: options.requiresBridge,
    resinSiblingBridge: options.resinSiblingBridge,
    bridgeAvailable: { auto: options.bridgeAt('auto'), '10mm': options.bridgeAt('10mm'), '6mm': options.bridgeAt('6mm') },
    canBridge: options.canBridge,
    /** Ring each size would add; null when Auto has nothing to add. */
    bridgeRings: { auto: automaticRing, '10mm': LARGE_RING, '6mm': SMALL_RING },
  };
}

export type StudioDerivedView = ReturnType<typeof selectStudioDerivedView>;

function reconcile(state: StudioState, catalog: CatalogProjection): StudioState {
  const options = placement(state, catalog);
  const { selected, port } = reconcileSelection(state.history.present, state.selectedInstanceId, state.port, options.ports);
  if (state.bridgeSize !== 'auto' && !options.bridgeAt(state.bridgeSize)) {
    return { ...state, selectedInstanceId: selected, port, bridgeSize: 'auto', notice: { category: 'bridge-reset' } };
  }
  return { ...state, selectedInstanceId: port?.instanceId ?? selected, port };
}

function commit(state: StudioState, catalog: CatalogProjection, result: CommandResult): StudioState {
  if (!result.ok) return { ...state, notice: { category: 'command-failure', reasonCode: result.reasonCode, message: result.message } };
  const history = commitDesign(state.history, result);
  if (history === state.history) return { ...state, notice: null };
  const selectedInstanceId = history.present.instances.some(instance => instance.id === result.affectedInstanceId)
    ? result.affectedInstanceId
    : state.history.present.attachments.find(edge => edge.childInstance === result.affectedInstanceId)?.parentInstance ?? 'instance-base';
  const stillSelected = selectedInstanceId === state.selectedInstanceId;
  return reconcile({ ...state, history, selectedInstanceId,
    port: stillSelected ? state.port : null,
    bridgeSize: stillSelected ? state.bridgeSize : 'auto', notice: null }, catalog);
}

export function reduceStudioState(state: StudioState, catalog: CatalogProjection, action: StudioAction,
  availability: StudioAvailability = null): StudioState {
  const design = state.history.present;
  const { candidate, selectedInstanceId, port } = state;
  switch (action.type) {
    case 'SELECT_INSTANCE':
      if (!design.instances.some(instance => instance.id === action.instanceId)) return state;
      return reconcile({ ...state, selectedInstanceId: action.instanceId,
        port: port?.instanceId === action.instanceId ? port : null, notice: null }, catalog);
    case 'SELECT_PORT':
      if (action.port && !placement({ ...state, port: action.port }, catalog).active) return state;
      return reconcile({ ...state, selectedInstanceId: action.port?.instanceId ?? selectedInstanceId,
        port: action.port, notice: null }, catalog);
    case 'SET_ACTIVE_TAB':
      if (action.tab === state.activeTab) return state;
      return { ...state, activeTab: action.tab, candidate: null, port: null, bridgeSize: 'auto', notice: null };
    case 'PICK_PRODUCT': {
      const product = catalog.productById[action.productId];
      if (!product?.selectable || !(state.activeTab === 'base' ? canBeBase(product) : product.role === state.activeTab)) return state;
      const colorId = action.colorId ?? (candidate?.productId === product.id ? candidate.colorId : product.defaultColorId);
      if (!product.allowedColors.some(color => color.colorId === colorId) ||
          (candidate?.productId === product.id && candidate.colorId === colorId)) return state;
      return reconcile({ ...state, candidate: { productId: product.id, colorId }, notice: null }, catalog);
    }
    case 'SET_CANDIDATE_COLOR':
      if (!candidate || !catalog.productById[candidate.productId].allowedColors.some(color => color.colorId === action.colorId)) return state;
      return reconcile({ ...state, candidate: { ...candidate, colorId: action.colorId }, notice: null }, catalog);
    case 'SET_BRIDGE_SIZE':
      return action.size === 'auto' || placement(state, catalog).bridgeAt(action.size)
        ? { ...state, bridgeSize: action.size, notice: null }
        : state;
    case 'ATTACH':
      if (!candidate || !port) return state;
      if (!action.bridge && placement(state, catalog).resinSiblingBridge) {
        return { ...state, notice: { category: 'resin-sibling-bridge' } };
      }
      return commit(state, catalog, attachComponent(design, catalog, {
        ...candidate, parentInstanceId: port.instanceId, parentAnchorId: port.anchorId,
        bridgeWithConnector: action.bridge, bridgeProductId: action.bridge ? bridgeIds[state.bridgeSize] : undefined,
        createInstanceId,
      }));
    case 'SWAP_BASE':
      if (!candidate || state.activeTab !== 'base') return state;
      return commit(state, catalog, swapBase(design, catalog, { targetProductId: candidate.productId, targetColorId: candidate.colorId }));
    case 'SWAP_CHAIN':
      if (!candidate || !selectedInstanceId || catalog.productById[candidate.productId].role !== 'chain' ||
        !design.instances.some(instance => instance.id === selectedInstanceId && catalog.productById[instance.productId].role === 'chain')) return state;
      return commit(state, catalog, swapChain(design, catalog, { instanceId: selectedInstanceId, targetProductId: candidate.productId, targetColorId: candidate.colorId }));
    case 'SWAP_CHARM': {
      const instanceId = action.instanceId ?? selectedInstanceId;
      const productId = action.productId ?? candidate?.productId;
      const colorId = action.colorId ?? (action.productId === undefined ? candidate?.colorId : undefined);
      if (!instanceId || !productId) return state;
      const instance = design.instances.find(item => item.id === instanceId);
      if (!instance) return state;
      const currentProduct = catalog.productById[instance.productId];
      const target = catalog.productById[productId];
      if (!currentProduct || currentProduct.role !== 'charm' || !target || target.role !== 'charm') return state;
      const resolvedColorId = colorId ??
        (target.allowedColors.some(color => color.colorId === instance.colorId) ? instance.colorId : target.defaultColorId);
      // PM-R12: replacing a charm with an archived product or color is not allowed.
      // Swapping a design whose current part became archived away from it remains allowed.
      if (archivedProduct(availability, productId) || archivedColor(availability, productId, resolvedColorId)) {
        return { ...state, notice: { category: 'archived-choice' } };
      }
      return commit(state, catalog, swapCharm(design, catalog, {
        instanceId, productId, colorId,
      }));
    }
    case 'REMOVE_COMPONENT':
      return commit(state, catalog, removeComponent(design, catalog, action));
    case 'REMOVE_LEAF':
      return selectedInstanceId ? commit(state, catalog, removeComponent(design, catalog, { instanceId: selectedInstanceId })) : state;
    case 'SET_INSTANCE_COLOR':
      return selectedInstanceId ? commit(state, catalog, setInstanceColor(design, catalog, { instanceId: selectedInstanceId, targetColorId: action.colorId })) : state;
    case 'UNDO':
    case 'REDO': {
      const history = action.type === 'UNDO' ? undoDesign(state.history) : redoDesign(state.history);
      return history === state.history ? state : reconcile({ ...state, history, notice: null }, catalog);
    }
    case 'SHOW_UNSUPPORTED_SCOPE':
      return { ...state, notice: { category: 'demonstrator-scope', evaluation: evaluateDemonstratorScope(action.capability) } };
    case 'CHECK_SELECTED_COMPATIBILITY':
      return { ...state, notice: { category: 'fixture-compatibility', evaluation: fixtureCompatibility(state, catalog) } };
    case 'DISMISS_NOTICE':
      return { ...state, notice: null };
  }
}

export type PlacementOption = {
  readonly port: AvailableAnchor;
  readonly direct: boolean;
  readonly rings: Readonly<Partial<Record<BridgeSize, string>>>;
};

/** Offer only routes that the command would accept with the current catalog. */
export function selectPlacementOptions(state: StudioState, catalog: CatalogProjection,
  availability: StudioAvailability = null, hostId?: string): readonly PlacementOption[] {
  const { candidate, history: { present: design } } = state;
  if (!candidate || archivedProduct(availability, candidate.productId) ||
      archivedColor(availability, candidate.productId, candidate.colorId)) return [];
  const options = placement(state, catalog);
  return options.ports.flatMap(port => {
    if (hostId && port.instanceId !== hostId) return [];
    const request = { ...candidate, parentInstanceId: port.instanceId, parentAnchorId: port.anchorId, createInstanceId };
    const direct = port.canAttachDirectly && attachComponent(design, catalog, request).ok;
    const rings: Partial<Record<BridgeSize, string>> = {};
    const atPort = placement({ ...state, port }, catalog);
    for (const size of ['auto', '10mm', '6mm'] as const) {
      if (!atPort.bridgeAt(size)) continue;
      const result = attachComponent(design, catalog, {
        ...request, bridgeWithConnector: true, bridgeProductId: bridgeIds[size],
      });
      if (!result.ok) continue;
      const ring = result.nextState.instances.find(instance => instance.id === result.bridgeInstanceId);
      if (ring && !archivedProduct(availability, ring.productId) &&
          !archivedColor(availability, ring.productId, ring.colorId)) rings[size] = ring.productId;
    }
    return direct || Object.keys(rings).length ? [{ port, direct, rings }] : [];
  });
}
