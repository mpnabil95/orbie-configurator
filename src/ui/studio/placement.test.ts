import { expect, it } from 'vitest';
import { createStudioState, reduceStudioState, selectPlacementOptions } from '../../application/studioController';
import { wp5Context as context } from '../../test/wp5Reference';
import { assemblyRows, preferredPlacement } from './placement';

const { catalog } = context;
const figure = { instanceId: 'instance-figure-8', anchorId: 'outer' };
const initial = createStudioState(context);
const onTab = reduceStudioState(initial, catalog, { type: 'SET_ACTIVE_TAB', tab: 'charm' });
const picking = reduceStudioState(onTab, catalog, {
  type: 'PICK_PRODUCT', productId: 'charm-lichera-letter-f', colorId: 'lichera-dark-galaxy',
});
const rows = assemblyRows(context.starter, catalog);
const archived = { archived: true, archivedColorIds: [], stockQty: null, preorder: false, leadTimeDays: null };

it('orders sibling branches by manifest anchor order even when stored edges are shuffled', () => {
  const shuffled = { ...context.starter, attachments: [...context.starter.attachments].reverse() };
  expect(assemblyRows(shuffled, catalog)).toEqual(rows);
  expect(rows.map(row => row.instance.id)).toEqual([
    'instance-base', 'instance-connector-top', 'instance-split-ring',
    'instance-connector-charm', 'instance-charm-starter', 'instance-figure-8',
  ]);
});

it('prioritizes an explicit usable target, then the selected host, then direct assembly order', () => {
  const direct = {
    port: { ...figure, instanceId: 'instance-split-ring', canAttachDirectly: true, canAutoBridge: false },
    direct: true, rings: {},
  };
  const bridged = {
    port: { ...figure, canAttachDirectly: false, canAutoBridge: true },
    direct: false, rings: { auto: 'ring' },
  };
  expect(preferredPlacement([bridged, direct], figure, direct.port.instanceId, rows)).toBe(bridged);
  expect(preferredPlacement([direct, bridged], null, figure.instanceId, rows)).toBe(bridged);
  expect(preferredPlacement([bridged, direct], null, 'instance-base', rows)).toBe(direct);
  expect(preferredPlacement([direct], figure, 'instance-base', rows)).toBe(direct);
  expect(preferredPlacement([], figure, 'instance-base', rows)).toBeUndefined();
});

it('resolves actual bridge options and drops an archived automatic ring', () => {
  const available = selectPlacementOptions(picking, catalog).find(option => option.port.instanceId === figure.instanceId);
  expect(available).toMatchObject({ direct: false, rings: { auto: 'connector-01-jump-ring-10mm' } });
  const gated = selectPlacementOptions(picking, catalog, { 'connector-01-jump-ring-10mm': archived })
    .find(option => option.port.instanceId === figure.instanceId);
  expect(gated?.rings.auto).toBeUndefined();
  expect(gated?.rings['6mm']).toBe('connector-01-jump-ring-6mm');
  expect(selectPlacementOptions(picking, catalog, { 'charm-lichera-letter-f': archived })).toEqual([]);
});
