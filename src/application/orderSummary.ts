import type { CatalogProjection, Product } from '../domain/controlledData';
import type { StockShortage } from './catalogAvailability';
import type { SemanticDesignState } from '../domain/semanticState';
import { calculateSimulatedPricing } from '../domain/simulatedPricing';

export type OrderLocale = 'id' | 'en';
export type FulfillmentMode = 'assemble-for-me' | 'diy-kit';

export const DEFAULT_WHATSAPP_ORDER_NUMBER = '6285786879706';
export const ORDER_NOTE_LIMIT = 240;
export const WHATSAPP_URL_LIMIT = 2000;

export interface OrderSummaryInput {
  readonly designState: SemanticDesignState;
  readonly catalog: CatalogProjection;
  readonly locale: OrderLocale;
  readonly displayName?: string;
  readonly fulfillmentMode: FulfillmentMode;
  readonly customerNote?: string;
  /** Products ordered in a larger quantity than the counted stock. */
  readonly shortages?: readonly StockShortage[];
}

export interface OrderBomLine {
  readonly productId: string;
  readonly colorId: string;
  readonly productName: string;
  readonly colorName: string;
  readonly quantity: number;
  readonly unitPriceIdr: number;
  readonly subtotalIdr: number;
}

export interface OrderWhatsAppFallback {
  readonly header: string;
  readonly bomLines: readonly string[];
  readonly notePrefix: string;
  readonly note: string;
  readonly footer: string;
  readonly omittedNotice: string;
}

export interface OrderSummarySuccess {
  readonly ok: true;
  readonly text: string;
  readonly fallback: OrderWhatsAppFallback;
  readonly displayName: string;
  readonly itemCount: number;
  readonly totalIdr: number;
  readonly bom: readonly OrderBomLine[];
  readonly hasLicheraResinCharm: boolean;
  readonly customerNote: string;
}

export type OrderSummaryResult =
  | OrderSummarySuccess
  | {
      readonly ok: false;
      readonly reasonCode: 'WP2-PRICING-UNKNOWN-PRODUCT';
      readonly message: string;
    };

export interface WhatsAppOrderUrl {
  readonly url: string;
  readonly isTruncatedFallback: boolean;
}

const copy = {
  id: {
    unnamed: 'Desain Starter (Belum Disimpan)',
    design: 'Desain',
    mode: 'Mode',
    itemCount: 'Jumlah komponen',
    fullTitle: '✦ RINGKASAN PESANAN ORBIÉ ✦',
    fallbackTitle: '✦ RINGKASAN PESANAN ORBIÉ — VERSI RINGKAS ✦',
    bomTitle: 'DAFTAR KOMPONEN (BOM)',
    total: 'Total simulasi komponen (IDR)',
    treeTitle: 'SUSUNAN RAKITAN',
    noteTitle: 'CATATAN PELANGGAN',
    notePrefix: 'Catatan pelanggan: ',
    disclaimer:
      'MVP-D06 — Total IDR ini adalah estimasi referensi komponen simulasi, belum termasuk biaya perakitan, kemasan, atau pengiriman. Harga final, ketersediaan stok, dan waktu pre-order resin dikonfirmasi melalui WhatsApp.',
    attachNotice: 'Lampirkan foto desain PNG hasil unduhan di chat WhatsApp ini.',
    compactDisclaimer:
      'MVP-D06 — Estimasi referensi komponen simulasi; belum termasuk biaya perakitan, kemasan, atau pengiriman. Harga final, ketersediaan stok, dan waktu pre-order resin dikonfirmasi melalui WhatsApp.',
    compactNotice:
      'Susunan rakitan lengkap tidak disertakan karena batas panjang tautan. Tempel susunan dari ringkasan lengkap atau lampirkan foto desain PNG di chat WhatsApp ini.',
    omittedNotice: '… +{count} komponen lainnya — lihat foto PNG.',
    stockNote: 'STOK PERLU DIKONFIRMASI',
    stockItem: '{name} (butuh {needed}, stok {stock})',
    compactStock: '{count} produk melebihi stok',
  },
  en: {
    unnamed: 'Starter Design (Unsaved)',
    design: 'Design',
    mode: 'Mode',
    itemCount: 'Components',
    fullTitle: '✦ ORBIÉ ORDER SUMMARY ✦',
    fallbackTitle: '✦ ORBIÉ ORDER SUMMARY — COMPACT VERSION ✦',
    bomTitle: 'BILL OF MATERIALS (BOM)',
    total: 'Simulated component total (IDR)',
    treeTitle: 'ASSEMBLY TREE',
    noteTitle: 'CUSTOMER NOTE',
    notePrefix: 'Customer note: ',
    disclaimer:
      'MVP-D06 — This IDR total is a simulated component reference estimate and excludes assembly, packaging, and shipping. Final price, stock availability, and resin pre-order lead time are confirmed via WhatsApp.',
    attachNotice: 'Attach the downloaded PNG design photo in this WhatsApp chat.',
    compactDisclaimer:
      'MVP-D06 — Simulated component reference estimate; excludes assembly, packaging, and shipping. Final price, stock, and resin pre-order lead time are confirmed via WhatsApp.',
    compactNotice:
      'The full assembly tree is omitted because of the link-length limit. Paste the tree from the full summary or attach the PNG design photo in this WhatsApp chat.',
    omittedNotice: '… +{count} more components — see the PNG photo.',
    stockNote: 'STOCK MUST BE CONFIRMED',
    stockItem: '{name} (needs {needed}, stock {stock})',
    compactStock: '{count} product(s) exceed stock',
  },
} as const;

function formatIdr(amount: number): string {
  const absolute = Math.trunc(Math.abs(amount)).toString();
  const grouped = absolute.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${amount < 0 ? '-' : ''}${grouped}`;
}

function localizeProductName(product: Product, locale: OrderLocale): string {
  return locale === 'en' ? product.nameEn : product.nameId;
}

function localizeColorName(product: Product, colorId: string, locale: OrderLocale): string {
  const color = product.allowedColors.find((candidate) => candidate.colorId === colorId);
  if (!color) return colorId;
  return locale === 'en' ? color.labelEn : color.labelId;
}

function normalizeCustomerNote(note: string | undefined): string {
  if (!note) return '';
  const normalized = note.replace(/\r\n?/g, '\n').trim();
  const characters = Array.from(normalized);
  if (characters.length <= ORDER_NOTE_LIMIT) return normalized;
  return `${characters.slice(0, ORDER_NOTE_LIMIT - 1).join('').trimEnd()}…`;
}

export function normalizeWhatsAppOrderNumber(raw?: string | null): string {
  const digits = raw?.replace(/\D/g, '') ?? '';
  if (!digits) return DEFAULT_WHATSAPP_ORDER_NUMBER;

  let normalized: string;
  if (digits.startsWith('0')) normalized = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) normalized = `628${digits.slice(1)}`;
  else if (digits.startsWith('62')) normalized = digits;
  else return DEFAULT_WHATSAPP_ORDER_NUMBER;

  return /^62[1-9]\d{7,12}$/.test(normalized)
    ? normalized
    : DEFAULT_WHATSAPP_ORDER_NUMBER;
}

export function configuredWhatsAppOrderNumber(): string {
  const meta = import.meta as ImportMeta & {
    readonly env?: Readonly<Record<string, string | undefined>>;
  };
  return normalizeWhatsAppOrderNumber(meta.env?.VITE_WHATSAPP_ORDER_NUMBER);
}

export function localizeFulfillmentMode(mode: FulfillmentMode, locale: OrderLocale): string {
  if (locale === 'en') {
    return mode === 'assemble-for-me'
      ? 'Assemble for Me (Ready-to-Use)'
      : 'DIY Kit (Assemble It Myself)';
  }
  return mode === 'assemble-for-me'
    ? 'Dirakitkan (Assemble for Me)'
    : 'DIY Kit (Rakit Sendiri)';
}

export function buildOrderSummaryText(input: OrderSummaryInput): OrderSummaryResult {
  const { designState, catalog, locale, fulfillmentMode } = input;
  const labels = copy[locale];
  const pricing = calculateSimulatedPricing(designState, catalog);
  if (!pricing.ok) {
    return {
      ok: false,
      reasonCode: pricing.reasonCode,
      message: pricing.message,
    };
  }

  const displayName = input.displayName?.trim() || labels.unnamed;
  const customerNote = normalizeCustomerNote(input.customerNote);
  const priceByInstance = new Map(pricing.perInstance.map((line) => [line.instanceId, line]));
  const bomByKey = new Map<string, {
    productId: string;
    colorId: string;
    productName: string;
    colorName: string;
    quantity: number;
    unitPriceIdr: number;
    subtotalIdr: number;
  }>();

  const productFor = (productId: string) => catalog.productById[productId]
    ?? catalog.products.find((product) => product.id === productId);

  for (const instance of designState.instances) {
    const product = productFor(instance.productId);
    const price = priceByInstance.get(instance.id);
    if (!product || !price) {
      return {
        ok: false,
        reasonCode: 'WP2-PRICING-UNKNOWN-PRODUCT',
        message: `Unknown productId "${instance.productId}" for instance "${instance.id}"`,
      };
    }
    const key = `${instance.productId}\u0000${instance.colorId}`;
    const existing = bomByKey.get(key);
    if (existing) {
      existing.quantity += 1;
      existing.subtotalIdr += price.unitPriceIdr;
    } else {
      bomByKey.set(key, {
        productId: instance.productId,
        colorId: instance.colorId,
        productName: localizeProductName(product, locale),
        colorName: localizeColorName(product, instance.colorId, locale),
        quantity: 1,
        unitPriceIdr: price.unitPriceIdr,
        subtotalIdr: price.unitPriceIdr,
      });
    }
  }

  const bom: readonly OrderBomLine[] = [...bomByKey.values()];
  const bomLines = bom.map(
    (line) => `- ${line.quantity}× ${line.productName} — ${line.colorName} — ${formatIdr(line.subtotalIdr)}`,
  );

  const instancesById = new Map(designState.instances.map((instance) => [instance.id, instance]));
  const childrenByParent = new Map<string, typeof designState.attachments[number][]>();
  for (const attachment of designState.attachments) {
    const list = childrenByParent.get(attachment.parentInstance) ?? [];
    list.push(attachment);
    childrenByParent.set(attachment.parentInstance, list);
  }

  const treeLines: string[] = [];
  const visited = new Set<string>();
  const walk = (instanceId: string, depth: number, parentAnchor?: string) => {
    if (visited.has(instanceId)) return;
    const instance = instancesById.get(instanceId);
    if (!instance) return;
    visited.add(instanceId);
    const product = productFor(instance.productId);
    const productName = product ? localizeProductName(product, locale) : instance.productId;
    const colorName = product ? localizeColorName(product, instance.colorId, locale) : instance.colorId;
    const indent = '  '.repeat(depth);
    const label = `${productName} — ${colorName}`;
    treeLines.push(parentAnchor === undefined
      ? `${indent}- ${label}`
      : `${indent}- [${parentAnchor}] ${label}`);
    for (const attachment of childrenByParent.get(instanceId) ?? []) {
      walk(attachment.childInstance, depth + 1, attachment.parentAnchor);
    }
  };
  walk('instance-base', 0);

  const totalLabel = `${labels.total}: ${formatIdr(pricing.totalIdr)}`;
  const modeLabel = localizeFulfillmentMode(fulfillmentMode, locale);
  const shortages = input.shortages ?? [];
  const shortageItems = shortages.map(({ productId, needed, stockQty }) => {
    const product = productFor(productId);
    return labels.stockItem.replace('{needed}', String(needed)).replace('{stock}', String(stockQty))
      .replace('{name}', () => product ? localizeProductName(product, locale) : productId);
  });
  const stockLine = (detail: string) => shortages.length ? [`${labels.stockNote}: ${detail}`] : [];
  const fullLines = [
    labels.fullTitle,
    `${labels.design}: ${displayName}`,
    `${labels.mode}: ${modeLabel}`,
    `${labels.itemCount}: ${designState.instances.length}`,
    ...stockLine(shortageItems.join(', ')),
    '',
    labels.bomTitle,
    ...bomLines,
    totalLabel,
    '',
    labels.treeTitle,
    ...treeLines,
  ];
  if (customerNote) {
    fullLines.push('', labels.noteTitle, customerNote);
  }
  fullLines.push('', labels.disclaimer, labels.attachNotice);

  const fallback: OrderWhatsAppFallback = {
    header: [
      labels.fallbackTitle,
      `${labels.design}: ${displayName}`,
      `${labels.mode}: ${modeLabel}`,
      `${labels.itemCount}: ${designState.instances.length}`,
      // Short and near the top: it must survive the length limit.
      ...stockLine(labels.compactStock.replace('{count}', String(shortages.length))),
      '',
      labels.bomTitle,
    ].join('\n'),
    bomLines,
    notePrefix: labels.notePrefix,
    note: customerNote,
    footer: [
      totalLabel,
      '',
      labels.compactDisclaimer,
      labels.compactNotice,
    ].join('\n'),
    omittedNotice: labels.omittedNotice,
  };

  const hasLicheraResinCharm = designState.instances.some((instance) => {
    const product = productFor(instance.productId);
    return product !== undefined
      && product.variantPaths !== undefined
      && product.id.startsWith('charm-lichera-');
  });

  return {
    ok: true,
    text: fullLines.join('\n'),
    fallback,
    displayName,
    itemCount: designState.instances.length,
    totalIdr: pricing.totalIdr,
    bom,
    hasLicheraResinCharm,
    customerNote,
  };
}

export function buildWhatsAppOrderUrl(
  summaryText: string,
  fallback: OrderWhatsAppFallback,
  recipientNumber?: string | null,
): WhatsAppOrderUrl {
  const phone = recipientNumber === undefined
    ? configuredWhatsAppOrderNumber()
    : normalizeWhatsAppOrderNumber(recipientNumber);
  const prefix = `https://wa.me/${phone}?text=`;
  const toUrl = (text: string) => `${prefix}${encodeURIComponent(text)}`;
  const fits = (text: string) => prefix.length + encodeURIComponent(text).length <= WHATSAPP_URL_LIMIT;

  const fullUrl = toUrl(summaryText);
  if (fullUrl.length <= WHATSAPP_URL_LIMIT) {
    return { url: fullUrl, isTruncatedFallback: false };
  }

  const compose = (lines: readonly string[], note: string) => {
    const parts = [fallback.header, ...lines];
    if (fallback.note && note) parts.push('', `${fallback.notePrefix}${note}`);
    parts.push('', fallback.footer);
    return parts.join('\n');
  };

  const allLinesText = compose(fallback.bomLines, fallback.note);
  if (fits(allLinesText)) {
    return { url: toUrl(allLinesText), isTruncatedFallback: true };
  }

  for (let keep = fallback.bomLines.length - 1; keep >= 0; keep -= 1) {
    const dropped = fallback.bomLines.length - keep;
    const notice = fallback.omittedNotice.replace('{count}', String(dropped));
    const candidate = compose(
      [...fallback.bomLines.slice(0, keep), notice],
      fallback.note,
    );
    if (fits(candidate)) {
      return { url: toUrl(candidate), isTruncatedFallback: true };
    }
  }

  const droppedAll = fallback.bomLines.length > 0
    ? [fallback.omittedNotice.replace('{count}', String(fallback.bomLines.length))]
    : [];
  const noteCharacters = Array.from(fallback.note);
  for (let keep = noteCharacters.length - 1; keep >= 0; keep -= 1) {
    const shortenedNote = keep === 0
      ? ''
      : `${noteCharacters.slice(0, keep).join('').trimEnd()}…`;
    const candidate = compose(droppedAll, shortenedNote);
    if (fits(candidate)) {
      return { url: toUrl(candidate), isTruncatedFallback: true };
    }
  }

  const minimal = `${fallback.header}\n${fallback.footer}`;
  if (fits(minimal)) {
    return { url: toUrl(minimal), isTruncatedFallback: true };
  }

  // Final defensive guarantee for pathological header/footer input.
  const characters = Array.from(minimal);
  let low = 0;
  let high = characters.length;
  let best = '…';
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const candidate = `${characters.slice(0, middle).join('')}…`;
    if (fits(candidate)) {
      best = candidate;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return { url: toUrl(best), isTruncatedFallback: true };
}
