import { chainAssemblyFixture } from '../test/chainAssemblyFixture';
import { describe, expect, it } from 'vitest';
import { LARGE_RING, SMALL_RING } from '../domain/semanticGraph';
import { wp5Context as context } from '../test/wp5Reference';
import type { CatalogAvailability } from './catalogPorts';
import { createStudioState, reduceStudioState, selectStudioDerivedView, type StudioAction, type StudioState } from './studioController';

const { catalog } = context;
const starter = chainAssemblyFixture();
const chain = 'instance-chain';
const bottom = 'instance-connector-bottom';
const root = 'instance-base';
const k = 'charm-lichera-letter-k';
const star = 'charm-03-mini-star';
const splitRing = 'connector-03-split-ring';
const violet = 'lichera-violet-allure';
const mystic = 'lichera-mystic-veil';
const shortChain = 'chain-01-metal-extender-4link';
const longChain = 'chain-01-metal-extender-70mm';
const plastic = 'chain-02-plastic-oval';

const start = () => ({ ...createStudioState(context, starter), selectedInstanceId: chain });
const derived = (state: StudioState) => selectStudioDerivedView(state, catalog);
const run = (state: StudioState, ...actions: StudioAction[]) =>
  actions.reduce((previous, action) => reduceStudioState(previous, catalog, action), state);
const pick = (state: StudioState, tab: StudioState['activeTab'], productId: string) =>
  run(state, { type: 'SET_ACTIVE_TAB', tab }, { type: 'PICK_PRODUCT', productId });
const selectPort = (state: StudioState, instanceId: string, anchorId: string) =>
  run(state, { type: 'SELECT_PORT', port: { instanceId, anchorId } });
const select = (state: StudioState, instanceId: string) => run(state, { type: 'SELECT_INSTANCE', instanceId });
const attach = (state: StudioState, bridge = false) => run(state, { type: 'ATTACH', bridge });

describe('Studio controller with the Option B fixture', () => {
  it('starts from the exact controlled starter with no chains and Rp 8.180', () => {
    const state = createStudioState(context);
    expect(state.history.present).toBe(context.starter);
    expect(state.activeTab).toBe('base');
    expect(derived(state)).toMatchObject({
      chainOccupancies: [],
      pricing: { ok: true, totalIdr: 8180 },
    });
  });

  it.each([
    ['chain-01-metal-extender-50mm', 14], [longChain, 19], [plastic, 8], [shortChain, 4],
  ])('uses manifest occupancy after swapping the selected chain to %s', (productId, capacity) => {
    const state = run(pick(start(), 'chain', productId), { type: 'SWAP_CHAIN' });
    expect(derived(state).chainOccupancies).toMatchObject([{ chainProductId: productId, capacity }]);
  });

  it('requires a bridge on every chain side slot, resolves Auto to 10 mm on upper metal and permits terminal 6 mm', () => {
    let state = pick(start(), 'charm', k);
    const chainPorts = derived(state).ports.filter(port => port.instanceId === chain && /^link-/.test(port.anchorId));
    expect(chainPorts).toHaveLength(19);
    expect(chainPorts.every(port => !port.canAttachDirectly && port.canAutoBridge)).toBe(true);

    state = selectPort(state, chain, 'link-01');
    expect(derived(state)).toMatchObject({ requiresBridge: true, directAvailable: false, bridgeAvailable: { auto: true, '10mm': true, '6mm': false } });
    expect(attach(state).notice).toMatchObject({ category: 'command-failure', reasonCode: 'WP2-RULE-NOT-ALLOWED' });
    const auto = attach(state, true);
    expect(auto.history.present.instances.at(-2)?.productId).toBe(LARGE_RING);
    expect(auto.history.present.instances.at(-1)).toMatchObject({ productId: k, colorId: mystic });
    expect(auto.history.past).toEqual([starter]);

    state = selectPort(state, chain, 'link-19');
    expect(derived(state).bridgeAvailable['6mm']).toBe(true);
    const terminal = attach(run(state, { type: 'SET_BRIDGE_SIZE', size: '6mm' }), true);
    expect(terminal.history.present.instances.at(-2)?.productId).toBe(SMALL_RING);
  });

  it('offers direct placement on the starter bottom ring and removes the selected leaf without cascading', () => {
    const target = selectPort(pick(start(), 'charm', star), bottom, 'outer');
    expect(derived(target).directAvailable).toBe(true);
    expect(derived(target).requiresBridge).toBe(false);
    const placed = attach(target);
    expect(placed.selectedInstanceId).toBe('instance-part-1');
    expect(placed.history.present.attachments.at(-1)).toMatchObject({ parentInstance: bottom, childInstance: 'instance-part-1', rotationOffset: [0, 0, 0, 1] });
    expect(derived(placed).canRemove).toBe(true);
    expect(derived(select(placed, bottom)).canRemove).toBe(true);
    expect(run(select(placed, bottom), { type: 'REMOVE_LEAF' }).history).toBe(placed.history);
    const removed = run(placed, { type: 'REMOVE_LEAF' });
    expect(removed.history.present).toEqual(starter);
    expect(removed.selectedInstanceId).toBe(bottom);
    expect(attach(selectPort(removed, bottom, 'outer')).selectedInstanceId).toBe('instance-part-1');
    expect(derived(select(removed, root)).canRemove).toBe(false);
  });

  it('keeps 10 mm on a plastic side slot across all LICHÉRA designs', () => {
    const swapped = run(pick(start(), 'chain', plastic), { type: 'SWAP_CHAIN' });
    const target = selectPort(pick(swapped, 'charm', k), chain, 'link-03-left');
    const selected = run(target, { type: 'SET_CANDIDATE_COLOR', colorId: violet }, { type: 'SET_BRIDGE_SIZE', size: '6mm' });
    expect(derived(selected).bridgeAvailable['6mm']).toBe(false);
    expect(selected.bridgeSize).toBe('auto');
    const violetDesign = attach(selected, true);
    expect(violetDesign.history.present.instances.at(-2)?.productId).toBe(LARGE_RING);
    const changed = run(violetDesign, { type: 'SET_INSTANCE_COLOR', colorId: mystic });
    expect(changed.history.present.instances.at(-1)?.colorId).toBe(mystic);
    expect(changed.history.present.attachments).toEqual(violetDesign.history.present.attachments);
  });

  it('requires a bridge on both Flat Split Ring roles and Figure-8 and rejects an occupied root swap', () => {
    const hub = run(pick(start(), 'base', splitRing), { type: 'SWAP_BASE' });
    expect(hub.history.present.instances[0].productId).toBe(splitRing);
    const hubTarget = selectPort(pick(hub, 'charm', star), root, 'left-eye');
    expect(derived(hubTarget)).toMatchObject({ requiresBridge: true, directAvailable: false });
    const attachedHub = attach(selectPort(pick(hub, 'connector', splitRing), root, 'left-eye'));
    const attachedTarget = selectPort(pick(attachedHub, 'charm', star), attachedHub.selectedInstanceId!, 'right-eye');
    expect(derived(attachedTarget)).toMatchObject({ requiresBridge: true, directAvailable: false });

    const figure = attach(selectPort(pick(attachedHub, 'connector', 'connector-02-figure-8'), bottom, 'outer'));
    const figureTarget = selectPort(pick(figure, 'charm', star), figure.selectedInstanceId!, 'outer');
    expect(derived(figureTarget)).toMatchObject({ requiresBridge: true, directAvailable: false, bridgeAvailable: { auto: true } });
    const rejected = run(pick(figure, 'base', 'base-01-star-ring'), { type: 'SWAP_BASE' });
    expect(rejected.notice?.category).toBe('command-failure');
    expect(rejected.history).toBe(figure.history);
  });

  it('swaps a selected branch chain in place and atomically rejects an incompatible branch remap', () => {
    const branch = attach(selectPort(pick(start(), 'chain', shortChain), bottom, 'outer'));
    const branchId = branch.selectedInstanceId!;
    const expanded = run(pick(branch, 'chain', longChain), { type: 'SWAP_CHAIN' });
    expect(derived(expanded).chainOccupancies).toMatchObject([
      { chainInstanceId: chain, capacity: 19 }, { chainInstanceId: branchId, capacity: 19 },
    ]);

    const end = attach(run(selectPort(pick(branch, 'charm', k), branchId, 'link-04'),
      { type: 'SET_BRIDGE_SIZE', size: '6mm' }), true);
    const attempt = run(pick(select(end, branchId), 'chain', longChain), { type: 'SWAP_CHAIN' });
    expect(attempt.notice?.category).toBe('command-failure');
    expect(attempt.history).toBe(end.history);
  });

  it('undos a whole bridge and preserves Redo on failed and no-op mutations', () => {
    const target = selectPort(pick(start(), 'charm', star), chain, 'link-01');
    const placed = attach(target, true);
    const undone = run(placed, { type: 'UNDO' });
    expect(undone.history.present).toBe(starter);
    expect(undone.selectedInstanceId).toBe(root);
    expect(undone.port).toBeNull();
    const pending = selectPort(undone, chain, 'link-01');
    expect(pending.selectedInstanceId).toBe(chain);
    expect(pending.port).toEqual({ instanceId: chain, anchorId: 'link-01' });
    const failure = attach(pending);
    expect(failure.history).toBe(undone.history);
    const noOp = run(failure, { type: 'SET_INSTANCE_COLOR', colorId: 'silver' });
    expect(noOp.history).toBe(undone.history);
    const redone = run(noOp, { type: 'REDO' });
    expect(redone.history.present).toBe(placed.history.present);
    expect(redone.port).toBeNull();
    expect(redone.selectedInstanceId).toBe(chain);
  });

  it('retains at most 50 semantic operations through repeated undo and redo', () => {
    let state = select(start(), root);
    for (let index = 0; index < 55; index++) {
      state = run(state, { type: 'SET_INSTANCE_COLOR', colorId: index % 2 ? 'hitam' : 'putih' });
    }
    const latest = state.history.present;
    expect(state.history.past).toHaveLength(50);
    for (let index = 0; index < 51; index++) state = run(state, { type: 'UNDO' });
    expect(state.history.past).toHaveLength(0);
    expect(state.history.future).toHaveLength(50);
    for (let index = 0; index < 51; index++) state = run(state, { type: 'REDO' });
    expect(state.history.present).toBe(latest);
  });

  it('keeps fixture, demonstrator scope and WP-6 pending outcomes separate from state', () => {
    const state = start();
    const fixture = run(state, { type: 'CHECK_SELECTED_COMPATIBILITY' });
    expect(fixture.notice).toMatchObject({ category: 'fixture-compatibility', evaluation: { outcome: 'SUPPORTED_BY_THIS_REFERENCE_FIXTURE' } });
    const scope = run(fixture, { type: 'SHOW_UNSUPPORTED_SCOPE', capability: 'freeform-editing' });
    expect(scope.notice).toMatchObject({ category: 'demonstrator-scope', evaluation: { outcome: 'NOT_SUPPORTED_BY_THIS_DEMONSTRATOR' } });
    const dismissed = run(scope, { type: 'DISMISS_NOTICE' });
    expect(dismissed.notice).toBeNull();
    expect(dismissed.history).toBe(state.history);
  });
});

it.each([
  ['instance-split-ring', 'left-eye'],
  ['instance-figure-8', 'outer'],
  ['instance-connector-top', 'outer-2'],
  ['instance-connector-charm', 'outer'],
])('adds a first chain on %s and swaps the selected chain', (instanceId, anchorId) => {
  let state = createStudioState(context);
  const detached = state.history.present.attachments.find(edge => edge.parentInstance === instanceId && edge.parentAnchor === anchorId);
  if (detached) state = run(state, { type: 'REMOVE_COMPONENT', instanceId: detached.childInstance, cascadeSubtree: false });
  const attached = attach(selectPort(pick(state, 'chain', shortChain), instanceId, anchorId));
  const id = attached.selectedInstanceId;
  expect(derived(attached).chainOccupancies).toEqual([expect.objectContaining({
    chainInstanceId: id, capacity: 4, occupancyCount: 0,
  })]);
  const swapped = run(pick(attached, 'chain', plastic), { type: 'SWAP_CHAIN' });
  expect(derived(swapped).chainOccupancies).toEqual([expect.objectContaining({
    chainInstanceId: id, capacity: 8, occupancyCount: 0,
  })]);
});

it.each(['outer','outer-2'])('keeps the sibling port available through a bridge when %s holds resin', firstPort => {
  const top = 'instance-connector-top';
  let state = createStudioState(context);
  state = run(state,
    { type: 'REMOVE_COMPONENT', instanceId: 'instance-split-ring', cascadeSubtree: true },
    { type: 'REMOVE_COMPONENT', instanceId: 'instance-figure-8', cascadeSubtree: false });
  state = attach(selectPort(pick(state, 'charm', k),top,firstPort));
  const other = firstPort === 'outer' ? 'outer-2' : 'outer';
  const hardware = selectPort(pick(state, 'connector', splitRing),top,other);
  expect(derived(hardware).directAvailable).toBe(true);
  const resin = selectPort(pick(state, 'charm', 'charm-lichera-letter-f'),top,other);
  expect(derived(resin)).toMatchObject({ directAvailable: false, resinSiblingBridge: true, bridgeAvailable: { auto: true } });
  const rejected = attach(resin);
  expect(rejected.history).toBe(resin.history);
  expect(rejected.notice?.category).toBe('resin-sibling-bridge');
  const bridged = attach(resin,true);
  expect(bridged.history.present.instances).toHaveLength(5);
  expect(bridged.history.present.attachments).toContainEqual(expect.objectContaining({
    parentInstance: top, parentAnchor: other, childAnchor: 'inner',
  }));
});

it('reports the ring that Auto would really add', () => {
  let state = createStudioState(context);
  expect(selectStudioDerivedView(state, context.catalog).bridgeRings.auto).toBeNull();
  state = reduceStudioState(state, context.catalog, { type: 'SET_ACTIVE_TAB', tab: 'charm' });
  state = reduceStudioState(state, context.catalog, { type: 'PICK_PRODUCT', productId: 'charm-03-mini-star' });
  const ports = selectStudioDerivedView(state, context.catalog).ports.filter(port => port.canAutoBridge);
  expect(ports.length).toBeGreaterThan(0);
  for (const port of ports) {
    const selected = reduceStudioState(state, context.catalog, { type: 'SELECT_PORT', port });
    const { bridgeRings } = selectStudioDerivedView(selected, context.catalog);
    const attached = reduceStudioState(selected, context.catalog, { type: 'ATTACH', bridge: true });
    const added = attached.history.present.instances.slice(context.starter.instances.length);
    expect(added.map(instance => instance.productId)).toEqual([bridgeRings.auto, 'charm-03-mini-star']);
  }
});


describe('Studio SWAP_CHARM direct replacement and PM-R12 archive guard', () => {
  const charmId = 'instance-charm-starter';
  const letterA = 'charm-lichera-letter-a';
  const letterB = 'charm-lichera-letter-b';
  const letterF = 'charm-lichera-letter-f';
  const mystic = 'lichera-mystic-veil';
  const darkGalaxy = 'lichera-dark-galaxy';
  const availabilityEntry = (overrides: Partial<{
    archived: boolean; archivedColorIds: readonly string[];
  }> = {}) => ({
    archived: false, stockQty: null, preorder: false, leadTimeDays: null, archivedColorIds: [], ...overrides,
  });
  const availability = (productId: string, overrides: Partial<{
    archived: boolean; archivedColorIds: readonly string[];
  }>): CatalogAvailability => ({ [productId]: availabilityEntry(overrides) });

  it('commits one semantic step, keeps the selected charm and supports Undo/Redo', () => {
    let state = select(createStudioState(context), charmId);
    const original = state.history.present;
    state = reduceStudioState(state, catalog, {
      type: 'SWAP_CHARM', productId: letterA, colorId: mystic,
    });
    expect(state.notice).toBeNull();
    expect(state.selectedInstanceId).toBe(charmId);
    expect(state.history.past).toEqual([original]);
    expect(state.history.present.instances.find(instance => instance.id === charmId)).toEqual({
      id: charmId, productId: letterA, colorId: mystic,
    });
    expect(state.history.present.attachments).toEqual(original.attachments);

    const undone = reduceStudioState(state, catalog, { type: 'UNDO' });
    expect(undone.history.present).toBe(original);
    expect(undone.selectedInstanceId).toBe(charmId);
    const redone = reduceStudioState(undone, catalog, { type: 'REDO' });
    expect(redone.history.present).toBe(state.history.present);
    expect(redone.selectedInstanceId).toBe(charmId);
  });

  it('changes the motif of the same letter in one history step and preserves selection', () => {
    const initial = select(createStudioState(context), charmId);
    const changed = reduceStudioState(initial, catalog, {
      type: 'SWAP_CHARM', instanceId: charmId, productId: letterF, colorId: mystic,
    });
    expect(changed.notice).toBeNull();
    expect(changed.selectedInstanceId).toBe(charmId);
    expect(changed.history.past).toEqual([initial.history.present]);
    expect(changed.history.present.attachments).toEqual(initial.history.present.attachments);
    expect(changed.history.present.instances.find(instance => instance.id === charmId))
      .toEqual({ id: charmId, productId: letterF, colorId: mystic });
    expect(reduceStudioState(changed, catalog, { type: 'UNDO' }).history.present).toBe(initial.history.present);
  });

  it('uses the picked candidate when SWAP_CHARM omits product and color', () => {
    let state = select(createStudioState(context), charmId);
    state = run(state,
      { type: 'SET_ACTIVE_TAB', tab: 'charm' },
      { type: 'PICK_PRODUCT', productId: letterB, colorId: 'lichera-black-forest' });
    state = reduceStudioState(state, catalog, { type: 'SWAP_CHARM' });
    expect(state.notice).toBeNull();
    expect(state.history.present.instances.find(instance => instance.id === charmId)).toEqual({
      id: charmId, productId: letterB, colorId: 'lichera-black-forest',
    });
  });

  it('rejects swaps to an archived product or color without changing history or selection', () => {
    const initial = select(createStudioState(context), charmId);
    const archivedProduct = reduceStudioState(initial, catalog, {
      type: 'SWAP_CHARM', productId: letterA, colorId: mystic,
    }, availability(letterA, { archived: true }));
    expect(archivedProduct.notice).toEqual({ category: 'archived-choice' });
    expect(archivedProduct.history).toBe(initial.history);
    expect(archivedProduct.selectedInstanceId).toBe(charmId);

    const archivedColor = reduceStudioState(initial, catalog, {
      type: 'SWAP_CHARM', productId: letterB, colorId: mystic,
    }, availability(letterB, { archivedColorIds: [mystic] }));
    expect(archivedColor.notice).toEqual({ category: 'archived-choice' });
    expect(archivedColor.history).toBe(initial.history);

    const preserveArchived = reduceStudioState(
      reduceStudioState(initial, catalog, { type: 'SWAP_CHARM', productId: letterB, colorId: mystic }),
      catalog,
      { type: 'SWAP_CHARM', productId: letterA },
      availability(letterA, { archivedColorIds: [mystic] }),
    );
    expect(preserveArchived.notice).toEqual({ category: 'archived-choice' });
  });

  it('allows swapping away from an archived current charm and clears any stale notice', () => {
    const archivedCurrent = availability(letterF, { archived: true, archivedColorIds: [darkGalaxy] });
    const initial = reduceStudioState(select(createStudioState(context), charmId), catalog,
      { type: 'CHECK_SELECTED_COMPATIBILITY' }, archivedCurrent);
    expect(initial.notice).not.toBeNull();
    const swapped = reduceStudioState(initial, catalog, {
      type: 'SWAP_CHARM', productId: letterA, colorId: mystic,
    }, archivedCurrent);
    expect(swapped.notice).toBeNull();
    expect(swapped.history.present.instances.find(instance => instance.id === charmId)).toEqual({
      id: charmId, productId: letterA, colorId: mystic,
    });
    expect(swapped.selectedInstanceId).toBe(charmId);
  });
});
