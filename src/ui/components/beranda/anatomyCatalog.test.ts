import { describe, expect, it } from 'vitest';
import { wp5Context as context } from '../../../test/wp5Reference';
import {
  ANATOMY_ROLE_CONFIGS,
  countDecorativeSlots,
  formatReferenceDimensions,
  getAnatomyProduct,
  resolveActiveColor,
} from './anatomyCatalog';

const catalog = context.catalog;
const byId = catalog.productById;

describe('anatomyCatalog', () => {
  it('maps the four assembly roles to controlled products in order', () => {
    expect(ANATOMY_ROLE_CONFIGS.map((config) => config.role)).toEqual([
      'base',
      'connector',
      'chain',
      'charm',
    ]);
    expect(ANATOMY_ROLE_CONFIGS.map((config) => config.num)).toEqual([
      '01',
      '02',
      '03',
      '04',
    ]);

    for (const config of ANATOMY_ROLE_CONFIGS) {
      const product = getAnatomyProduct(catalog, config.role);
      expect(product?.id).toBe(config.productId);
      expect(product?.glbPath).toBeTruthy();
    }
  });

  it('uses single-link chain paths and distinct authored K variant paths', () => {
    expect(byId['chain-01-metal-extender-50mm'].glbPath).toBe('assets/glb/Chain_01_Link.glb');
    expect(byId['chain-02-plastic-oval'].glbPath).toBe('assets/glb/Chain_02_Link.glb');
    expect(byId['charm-lichera-letter-k']).toMatchObject({
      series: 'lichera-artisan', glbPath: 'assets/glb/lichera/letters/Charm_04_Lichera_K.glb',
    });
    expect(byId['charm-lichera-letter-k'].allowedColors).toHaveLength(11);
  });

  it('reads decorative slot capacity from anchors for every chain type', () => {
    expect(countDecorativeSlots(byId['chain-01-metal-extender-50mm'])).toBe(14);
    expect(countDecorativeSlots(byId['chain-01-metal-extender-70mm'])).toBe(19);
    expect(countDecorativeSlots(byId['chain-02-plastic-oval'])).toBe(8);
    expect(countDecorativeSlots(byId['chain-01-metal-extender-4link'])).toBe(4);
  });

  it('formats only dimensions present in the manifest', () => {
    expect(formatReferenceDimensions(byId['base-03-heart-carabiner'])).toBe('41 × 44 mm');
    expect(formatReferenceDimensions(byId['connector-01-jump-ring-10mm'])).toBe('Ø 10 mm');
    expect(formatReferenceDimensions(byId['chain-01-metal-extender-70mm'])).toBe('70 mm');
    expect(formatReferenceDimensions(byId['charm-02-crescent-moon-star'])).toBe('20 × 16 mm');
  });

  it('includes the featured connector as a selectable product', () => {
    expect(getAnatomyProduct(catalog, 'connector')?.selectable).toBe(true);
  });

  it('resolves requested or default allowed view-only color', () => {
    const charm = byId['charm-02-crescent-moon-star'];
    const base = byId['base-03-heart-carabiner'];

    expect(resolveActiveColor(charm, 'silver')?.colorId).toBe('silver');
    expect(resolveActiveColor(charm, 'not-a-real-color')?.colorId).toBe(charm.defaultColorId);
    expect(resolveActiveColor(base, 'pink')?.colorId).toBe('pink');
    expect(resolveActiveColor(undefined, 'pink')).toBeUndefined();
  });
});
