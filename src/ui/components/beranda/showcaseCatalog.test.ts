import { describe, expect, it } from 'vitest';
import { wp5Context as context } from '../../../test/wp5Reference';
import {
  buildShowcaseProducts,
  getShowcaseWindow,
  shortCatalogVersion,
  showcaseProductName,
} from './showcaseCatalog';

describe('showcaseCatalog', () => {
  it('orders starter defaults first and includes all 18 selectable products', () => {
    const products = buildShowcaseProducts(context.catalog, context.starter);

    expect(products).toHaveLength(18);
    expect(products.slice(0, 5).map((product) => product.id)).toEqual([
      'base-03-heart-carabiner',
      'connector-01-jump-ring-10mm',
      'chain-01-metal-extender-70mm',
      'connector-01-jump-ring-6mm',
      'charm-02-crescent-moon-star',
    ]);
    expect(products.map((product) => product.id)).toContain(
      'chain-01-metal-extender-50mm',
    );
  });

  it('windows four cards and reaches the final range without empty slots', () => {
    const products = buildShowcaseProducts(context.catalog, context.starter);
    const first = getShowcaseWindow(products, 0);
    const last = getShowcaseWindow(products, 14);

    expect(first.visible).toHaveLength(4);
    expect(first.start).toBe(0);
    expect(first.end).toBe(4);
    expect(first.canPrev).toBe(false);
    expect(first.canNext).toBe(true);

    expect(last.visible).toHaveLength(4);
    expect(last.start).toBe(14);
    expect(last.end).toBe(18);
    expect(last.canPrev).toBe(true);
    expect(last.canNext).toBe(false);
  });

  it('cleans bilingual Indonesian names without changing controlled product data', () => {
    const connector = context.catalog.productById['connector-01-jump-ring-10mm'];
    const chain70 = context.catalog.productById['chain-01-metal-extender-70mm'];

    expect(showcaseProductName(connector, 'id')).not.toContain(' / ');
    expect(showcaseProductName(connector, 'en')).toBe('Jump Ring 10 mm');

    expect(showcaseProductName(chain70, 'id')).toBe('Rantai Besi 70 mm');
    expect(chain70.nameId).toContain(' / ');
  });

  it('formats the short catalog version from the controlled version', () => {
    expect(shortCatalogVersion(context.catalog.identities.catalogVersion)).toBe('1.3');
  });
});
