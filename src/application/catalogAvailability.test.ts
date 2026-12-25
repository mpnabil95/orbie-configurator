import { expect, it } from 'vitest';
import type { SemanticDesignState } from '../domain/semanticState';
import { wp5Context } from '../test/wp5Reference';
import {
  archivedParts, isArchived, offeredColors, stockShortages, stockStatus, visibleProducts,
} from './catalogAvailability';
import type { ProductAvailability } from './catalogPorts';

const { catalog, starter } = wp5Context;
const entry = (patch: Partial<ProductAvailability>): ProductAvailability =>
  ({ archived: false, stockQty: null, preorder: false, leadTimeDays: null, archivedColorIds: [], ...patch });

it('treats unknown sales data as sold and not counted', () => {
  expect(visibleProducts(catalog, null)).toEqual(catalog.selectableCards);
  expect(offeredColors(catalog.products[0], null)).toEqual(catalog.products[0].allowedColors);
  expect(stockStatus(null, catalog.products[0].id)).toBeNull();
  expect(archivedParts(starter, null)).toEqual([]);
  expect(stockShortages(starter, null)).toEqual([]);
});

it('hides archived products but keeps them in the catalog', () => {
  const id = 'charm-03-mini-star';
  const availability = { [id]: entry({ archived: true }) };
  expect(isArchived(availability, id)).toBe(true);
  expect(visibleProducts(catalog, availability).map(product => product.id)).not.toContain(id);
  expect(catalog.productById[id]).toBeDefined();
});

it('offers an archived color only where it is already in use', () => {
  const product = catalog.productById['charm-03-mini-star'];
  const { colorId } = product.allowedColors[0];
  const availability = { [product.id]: entry({ archivedColorIds: [colorId] }) };
  expect(offeredColors(product, availability).map(color => color.colorId)).not.toContain(colorId);
  expect(offeredColors(product, availability, colorId)).toEqual(product.allowedColors);
});

it('describes counted, uncounted, empty and pre-order stock', () => {
  const status = (patch: Partial<ProductAvailability>) => stockStatus({ a: entry(patch) }, 'a');
  expect(status({ stockQty: null })).toBeNull();
  expect(status({ stockQty: 4 })).toEqual({ kind: 'available', quantity: 4 });
  expect(status({ stockQty: 0 })).toEqual({ kind: 'empty' });
  expect(status({ stockQty: 0, preorder: true, leadTimeDays: 14 })).toEqual({ kind: 'preorder', leadTimeDays: 14 });
  expect(status({ preorder: true })).toEqual({ kind: 'preorder', leadTimeDays: null });
});

it('names every archived product and color of a design once', () => {
  const clasp = starter.instances[0];
  const ring = starter.instances.find(instance => instance.productId === 'connector-01-jump-ring-10mm')!;
  expect(archivedParts(starter, {
    [clasp.productId]: entry({ archived: true, archivedColorIds: [clasp.colorId] }),
    [ring.productId]: entry({ archivedColorIds: [ring.colorId] }),
  })).toEqual([{ productId: clasp.productId, colorId: null }, { productId: ring.productId, colorId: ring.colorId }]);
});

it('adds up all colors of a product and ignores pre-orders', () => {
  const design: SemanticDesignState = { ...starter, instances: ['silver', 'gold', 'silver'].map((colorId, index) =>
    ({ id: `i${index}`, productId: 'charm-03-mini-star', colorId })) };
  expect(stockShortages(design, { 'charm-03-mini-star': entry({ stockQty: 2 }) }))
    .toEqual([{ productId: 'charm-03-mini-star', needed: 3, stockQty: 2 }]);
  expect(stockShortages(design, { 'charm-03-mini-star': entry({ stockQty: 3 }) })).toEqual([]);
  expect(stockShortages(design, { 'charm-03-mini-star': entry({ stockQty: 0, preorder: true }) })).toEqual([]);
});
