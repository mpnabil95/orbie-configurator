import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CatalogProjection } from '../domain/controlledData';
import type { SemanticDesignState } from '../domain/semanticState';
import { wp5Context as context } from '../test/wp5Reference';
import {
  buildOrderSummaryText,
  buildWhatsAppOrderUrl,
  configuredWhatsAppOrderNumber,
  DEFAULT_WHATSAPP_ORDER_NUMBER,
  localizeFulfillmentMode,
  normalizeWhatsAppOrderNumber,
  ORDER_NOTE_LIMIT,
  WHATSAPP_URL_LIMIT,
  type OrderSummaryInput,
  type OrderWhatsAppFallback,
} from './orderSummary';

afterEach(() => vi.unstubAllEnvs());

function input(overrides: Partial<OrderSummaryInput> = {}): OrderSummaryInput {
  return {
    designState: context.starter,
    catalog: context.catalog,
    locale: 'id',
    fulfillmentMode: 'assemble-for-me',
    ...overrides,
  };
}

function success(overrides: Partial<OrderSummaryInput> = {}) {
  const result = buildOrderSummaryText(input(overrides));
  if (!result.ok) throw new Error(result.message);
  return result;
}

function cloneWithCatalog(change: (catalog: CatalogProjection) => CatalogProjection): CatalogProjection {
  return change(context.catalog);
}

describe('CR-STUDIO-02 phone normalization and fulfillment labels', () => {
  it('normalizes Indonesian recipient formats and falls back to the Owner number', () => {
    expect(normalizeWhatsAppOrderNumber('85786879706')).toBe(DEFAULT_WHATSAPP_ORDER_NUMBER);
    expect(normalizeWhatsAppOrderNumber('085786879706')).toBe(DEFAULT_WHATSAPP_ORDER_NUMBER);
    expect(normalizeWhatsAppOrderNumber('+62 857-8687-9706')).toBe(DEFAULT_WHATSAPP_ORDER_NUMBER);
    expect(normalizeWhatsAppOrderNumber('6285786879706')).toBe(DEFAULT_WHATSAPP_ORDER_NUMBER);
    expect(normalizeWhatsAppOrderNumber('')).toBe(DEFAULT_WHATSAPP_ORDER_NUMBER);
    expect(normalizeWhatsAppOrderNumber(undefined)).toBe(DEFAULT_WHATSAPP_ORDER_NUMBER);
    expect(normalizeWhatsAppOrderNumber('12345')).toBe(DEFAULT_WHATSAPP_ORDER_NUMBER);
    expect(normalizeWhatsAppOrderNumber('abc')).toBe(DEFAULT_WHATSAPP_ORDER_NUMBER);
  });

  it('supports the Vite env override and falls back on invalid values', () => {
    vi.stubEnv('VITE_WHATSAPP_ORDER_NUMBER', '0812-3456-7890');
    expect(configuredWhatsAppOrderNumber()).toBe('6281234567890');
    vi.stubEnv('VITE_WHATSAPP_ORDER_NUMBER', 'not-a-number');
    expect(configuredWhatsAppOrderNumber()).toBe(DEFAULT_WHATSAPP_ORDER_NUMBER);
  });

  it('uses the exact bilingual fulfillment labels', () => {
    expect(localizeFulfillmentMode('assemble-for-me', 'id')).toBe('Dirakitkan (Assemble for Me)');
    expect(localizeFulfillmentMode('diy-kit', 'id')).toBe('DIY Kit (Rakit Sendiri)');
    expect(localizeFulfillmentMode('assemble-for-me', 'en')).toBe('Assemble for Me (Ready-to-Use)');
    expect(localizeFulfillmentMode('diy-kit', 'en')).toBe('DIY Kit (Assemble It Myself)');
  });
});

describe('CR-STUDIO-02 deterministic order summary', () => {
  it('formats the exact Indonesian starter summary at Rp 8.180', () => {
    const result = success();
    expect(result.totalIdr).toBe(8180);
    expect(result.itemCount).toBe(6);
    expect(result.hasLicheraResinCharm).toBe(true);
    expect(result.text).toBe(`✦ RINGKASAN PESANAN ORBIÉ ✦
Desain: Desain Starter (Belum Disimpan)
Mode: Dirakitkan (Assemble for Me)
Jumlah komponen: 6

DAFTAR KOMPONEN (BOM)
- 1× Lobster Clasp — Gold — Rp 1.500
- 1× Jump Ring 10 mm — Gold — Rp 100
- 1× Flat Split Ring — Gold — Rp 1.000
- 1× Figure-8 — Gold — Rp 500
- 1× Jump Ring 6 mm — Gold — Rp 80
- 1× LICHÉRA F — Dark Galaxy — Rp 5.000
Total simulasi komponen (IDR): Rp 8.180

SUSUNAN RAKITAN
- Lobster Clasp — Gold
  - [lower-eye] Jump Ring 10 mm — Gold
    - [outer] Flat Split Ring — Gold
      - [lower-eye] Jump Ring 6 mm — Gold
        - [outer] LICHÉRA F — Dark Galaxy
    - [outer-2] Figure-8 — Gold

MVP-D06 — Total IDR ini adalah estimasi referensi komponen simulasi, belum termasuk biaya perakitan, kemasan, atau pengiriman. Harga final, ketersediaan stok, dan waktu pre-order resin dikonfirmasi melalui WhatsApp.
Lampirkan foto desain PNG hasil unduhan di chat WhatsApp ini.`);
  });

  it('formats the exact English starter summary with the approved copy', () => {
    const result = success({ locale: 'en', displayName: 'Gold Starter' });
    expect(result.totalIdr).toBe(8180);
    expect(result.text).toContain('✦ ORBIÉ ORDER SUMMARY ✦');
    expect(result.text).toContain('Design: Gold Starter');
    expect(result.text).toContain('Mode: Assemble for Me (Ready-to-Use)');
    expect(result.text).toContain('Components: 6');
    expect(result.text).toContain('BILL OF MATERIALS (BOM)');
    expect(result.text).toContain('- 1× LICHÉRA F — Dark Galaxy — Rp 5.000');
    expect(result.text).toContain('Simulated component total (IDR): Rp 8.180');
    expect(result.text).toContain('ASSEMBLY TREE');
    expect(result.text).toContain('    - [outer-2] Figure-8 — Gold');
    expect(result.text).toContain('MVP-D06 — This IDR total is a simulated component reference estimate');
    expect(result.text).toContain('Attach the downloaded PNG design photo in this WhatsApp chat.');
  });

  it('derives every price from calculateSimulatedPricing and the supplied catalog', () => {
    const targetId = 'base-04-lobster-clasp';
    const products = context.catalog.products.map((product) => product.id === targetId
      ? { ...product, unitPriceIdr: 2000 }
      : product);
    const catalog = cloneWithCatalog((current) => ({
      ...current,
      products,
      productById: {
        ...current.productById,
        [targetId]: products.find((product) => product.id === targetId)!,
      },
    }));
    const result = success({ catalog });
    expect(result.totalIdr).toBe(8680);
    expect(result.text).toContain('Total simulasi komponen (IDR): Rp 8.680');
    expect(result.bom[0]).toMatchObject({ productId: targetId, subtotalIdr: 2000 });
  });

  it('aggregates duplicate product/color BOM lines in first-seen order', () => {
    const designState: SemanticDesignState = {
      ...context.starter,
      instances: context.starter.instances.map((instance) => instance.id === 'instance-figure-8'
        ? { ...instance, productId: 'connector-01-jump-ring-10mm', colorId: 'gold' }
        : instance),
    };
    const result = success({ designState });
    const jumpRings = result.bom.filter(
      (line) => line.productId === 'connector-01-jump-ring-10mm' && line.colorId === 'gold',
    );
    expect(jumpRings).toHaveLength(1);
    expect(jumpRings[0]).toMatchObject({ quantity: 2, subtotalIdr: 200 });
    expect(result.bom.map((line) => line.productId)).toEqual([
      'base-04-lobster-clasp',
      'connector-01-jump-ring-10mm',
      'connector-03-split-ring',
      'connector-01-jump-ring-6mm',
      'charm-lichera-letter-f',
    ]);
    expect(result.totalIdr).toBe(7780);
  });

  it('trims notes, caps by code point at exactly 240 including the ellipsis, and stays emoji-safe', () => {
    const longNote = `${'a'.repeat(ORDER_NOTE_LIMIT - 1)}😀😀   `;
    const capped = success({ customerNote: longNote });
    expect(Array.from(capped.customerNote)).toHaveLength(ORDER_NOTE_LIMIT);
    expect(capped.customerNote.endsWith('…')).toBe(true);
    expect(capped.text).toContain('CATATAN PELANGGAN\n');

    const exactEmoji = '😀'.repeat(ORDER_NOTE_LIMIT);
    const exact = success({ customerNote: `  ${exactEmoji}  ` });
    expect(exact.customerNote).toBe(exactEmoji);
    expect(Array.from(exact.customerNote)).toHaveLength(ORDER_NOTE_LIMIT);

    const blank = success({ customerNote: '   ' });
    expect(blank.customerNote).toBe('');
    expect(blank.text).not.toContain('CATATAN PELANGGAN');
  });

  it('detects LICHÉRA resin only when a matching catalog product is present', () => {
    const designState: SemanticDesignState = {
      ...context.starter,
      instances: context.starter.instances.map((instance) => instance.id === 'instance-charm-starter'
        ? { ...instance, productId: 'charm-03-mini-star', colorId: 'silver' }
        : instance),
    };
    expect(success({ designState }).hasLicheraResinCharm).toBe(false);
    expect(success().hasLicheraResinCharm).toBe(true);
  });

  it('fails closed when catalog pricing cannot resolve a product', () => {
    const catalog = cloneWithCatalog((current) => ({
      ...current,
      products: current.products.filter((product) => product.id !== 'base-04-lobster-clasp'),
    }));
    const result = buildOrderSummaryText(input({ catalog }));
    expect(result).toMatchObject({
      ok: false,
      reasonCode: 'WP2-PRICING-UNKNOWN-PRODUCT',
    });
  });
});

describe('CR-STUDIO-02 WhatsApp URL builder and fallback guarantees', () => {
  it('encodes a normal summary URL with the default recipient and returns no fallback flag', () => {
    const result = success();
    const link = buildWhatsAppOrderUrl(result.text, result.fallback, '85786879706');
    expect(link.isTruncatedFallback).toBe(false);
    expect(link.url.startsWith('https://wa.me/6285786879706?text=')).toBe(true);
    expect(decodeURIComponent(link.url.split('?text=')[1])).toBe(result.text);
  });

  it('switches to the BOM-only compact variant when the full URL exceeds 2000 characters', () => {
    const result = success();
    const link = buildWhatsAppOrderUrl('x'.repeat(3000), result.fallback, DEFAULT_WHATSAPP_ORDER_NUMBER);
    expect(link.isTruncatedFallback).toBe(true);
    expect(link.url.length).toBeLessThanOrEqual(WHATSAPP_URL_LIMIT);
    const decoded = decodeURIComponent(link.url.split('?text=')[1]);
    expect(decoded).toContain('DAFTAR KOMPONEN (BOM)');
    expect(decoded).toContain('Total simulasi komponen (IDR): Rp 8.180');
    expect(decoded).not.toContain('SUSUNAN RAKITAN');
    expect(decoded).toContain('Susunan rakitan lengkap tidak disertakan');
  });

  it('defensively shortens an emoji-heavy note so the URL stays at or below 2000 characters', () => {
    const result = success({ customerNote: '😀'.repeat(ORDER_NOTE_LIMIT) });
    const link = buildWhatsAppOrderUrl(result.text, result.fallback, DEFAULT_WHATSAPP_ORDER_NUMBER);
    expect(link.isTruncatedFallback).toBe(true);
    expect(link.url.length).toBeLessThanOrEqual(WHATSAPP_URL_LIMIT);
    const decoded = decodeURIComponent(link.url.split('?text=')[1]);
    expect(decoded).toContain('Total simulasi komponen (IDR): Rp 8.180');
    expect(decoded).toContain('MVP-D06');
    expect(decoded).toContain('…');
    expect(decoded).not.toContain('😀'.repeat(ORDER_NOTE_LIMIT));
  });

  it('drops trailing BOM lines with an explicit count when the compact BOM still does not fit', () => {
    const fallback: OrderWhatsAppFallback = {
      header: 'HEADER\nDAFTAR KOMPONEN',
      bomLines: Array.from({ length: 80 }, (_, index) => `- 1× Komponen ${index + 1} — Warna — Rp 1.000`),
      notePrefix: 'Catatan: ',
      note: '',
      footer: 'Total simulasi komponen (IDR): Rp 80.000\nMVP-D06',
      omittedNotice: '… +{count} komponen lainnya — lihat foto PNG.',
    };
    const link = buildWhatsAppOrderUrl('x'.repeat(3000), fallback, DEFAULT_WHATSAPP_ORDER_NUMBER);
    expect(link.isTruncatedFallback).toBe(true);
    expect(link.url.length).toBeLessThanOrEqual(WHATSAPP_URL_LIMIT);
    const decoded = decodeURIComponent(link.url.split('?text=')[1]);
    expect(decoded).toContain('komponen lainnya');
    expect(decoded).toContain('Total simulasi komponen (IDR): Rp 80.000');
  });

  it('applies a final defensive cap even for pathological header/footer input', () => {
    const fallback: OrderWhatsAppFallback = {
      header: `HEADER ${'H'.repeat(2500)}`,
      bomLines: [],
      notePrefix: 'Catatan: ',
      note: '',
      footer: `FOOTER ${'F'.repeat(2500)}`,
      omittedNotice: '… +{count} komponen lainnya.',
    };
    const link = buildWhatsAppOrderUrl('x'.repeat(3000), fallback, DEFAULT_WHATSAPP_ORDER_NUMBER);
    expect(link.isTruncatedFallback).toBe(true);
    expect(link.url.length).toBeLessThanOrEqual(WHATSAPP_URL_LIMIT);
    expect(link.url.startsWith('https://wa.me/6285786879706?text=')).toBe(true);
  });
});

describe('Gate 3 stock note', () => {
  const shortages = context.starter.instances.map(({ productId }) => ({ productId, needed: 12, stockQty: 3 }));

  it('names every short product in the full message and nothing without shortages', () => {
    expect(success({ shortages: shortages.slice(0, 1) }).text)
      .toContain('Jumlah komponen: 6\nSTOK PERLU DIKONFIRMASI: Lobster Clasp (butuh 12, stok 3)\n');
    expect(success({ shortages: shortages.slice(0, 1), locale: 'en' }).text)
      .toContain('STOCK MUST BE CONFIRMED: Lobster Clasp (needs 12, stock 3)');
    expect(success({ shortages: [] }).text).toBe(success().text);
  });

  it('survives the compact message and its length limit', () => {
    for (const customerNote of ['', 'x'.repeat(240), '✨'.repeat(240)]) {
      const result = success({ shortages, customerNote, displayName: 'Desain '.repeat(8) });
      const link = buildWhatsAppOrderUrl(`${result.text}${'panjang '.repeat(300)}`, result.fallback);
      expect(link.isTruncatedFallback).toBe(true);
      expect(link.url.length).toBeLessThanOrEqual(WHATSAPP_URL_LIMIT);
      expect(decodeURIComponent(link.url.split('?text=')[1])).toContain('STOK PERLU DIKONFIRMASI: 6 produk melebihi stok');
    }
  });
});
