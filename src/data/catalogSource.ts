import type { CatalogAvailability, CatalogData, CatalogSource, ModelAssets } from '../application/catalogPorts';
import { assetPaths, buildValidatedContext, deepFreeze } from '../domain/catalogProjection';
import { CONTROLLED_IDENTITIES, type Manifest } from '../domain/controlledData';
import { validateManifestAndStarter } from '../domain/validateControlledData';
import { checkHybridInventory, checkLetterCalibration } from './licheraHybridData';
import { createApiClient, type ApiClientOptions } from './apiClient';
import { createBrowserByteProvider } from './loaders/browserByteProvider';
import { loadControlledData } from './loaders/controlledDataLoader';

type Env = Readonly<Record<string, unknown>>;
type Fields = Readonly<Record<string, unknown>>;

const isRecord = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

function fail(reason: string): never {
  throw new Error(reason);
}

/** Texts and prices are shown to customers, but the domain validator does not check all of their types. */
function checkTexts(manifest: Manifest) {
  for (const product of manifest.products) {
    if (![product.nameId, product.nameEn, product.material].every(isText) || !isCount(product.unitPriceIdr)) {
      fail(`product text or price: ${product.id}`);
    }
    if (!product.allowedColors.every(color => isText(color.labelId) && isText(color.labelEn))) fail(`color label: ${product.id}`);
  }
}

function decodeAvailability(raw: unknown, manifest: Manifest): CatalogAvailability {
  if (!isRecord(raw) || Object.keys(raw).length !== manifest.products.length) return fail('products');
  return Object.fromEntries(manifest.products.map(({ id, allowedColors }) => {
    const row = raw[id];
    if (!isRecord(row)) return fail(`products.${id}`);
    const { status, stockQty, fulfillmentType, poLeadTimeDays, archivedColorIds } = row;
    const known = allowedColors.map(color => color.colorId);
    if ((status !== 'active' && status !== 'archived') || (stockQty !== null && !isCount(stockQty)) ||
        (fulfillmentType !== 'ready' && fulfillmentType !== 'preorder_resin') ||
        (poLeadTimeDays !== null && !isCount(poLeadTimeDays)) ||
        !Array.isArray(archivedColorIds) || !archivedColorIds.every(colorId => known.includes(colorId))) {
      return fail(`products.${id}`);
    }
    return [id, {
      archived: status === 'archived', stockQty, preorder: fulfillmentType === 'preorder_resin',
      leadTimeDays: poLeadTimeDays, archivedColorIds: archivedColorIds as string[],
    }];
  }));
}

function decodeAssets(raw: unknown, manifest: Manifest): ModelAssets {
  const paths = new Set(manifest.products.flatMap(assetPaths));
  if (!isRecord(raw) || Object.keys(raw).length !== paths.size) return fail('assets');
  return Object.fromEntries([...paths].map(path => {
    const row = raw[path];
    if (!isRecord(row)) return fail(`assets.${path}`);
    const { url, sha256, byteSize } = row;
    if ((url !== null && !(typeof url === 'string' && /^https?:\/\//.test(url))) ||
        typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256) || !isCount(byteSize) || byteSize === 0) {
      return fail(`assets.${path}`);
    }
    return [path, { url, sha256, byteSize }];
  }));
}

/** Accepts the whole answer or throws: server data is never completed with bundled data. */
export function decodeCatalog(body: unknown): CatalogData {
  const data = isRecord(body) ? body.data : undefined;
  if (!isRecord(data)) return fail('data');
  const errors = validateManifestAndStarter(data.manifest, data.starterDesignV3);
  if (errors.length > 0) fail(`${errors[0].code} ${errors[0].path ?? ''}`);
  const manifest = data.manifest as Manifest;
  const identity = manifest.fixtureIdentity;
  for (const key of Object.keys(CONTROLLED_IDENTITIES) as (keyof typeof CONTROLLED_IDENTITIES)[]) {
    if (identity[key] !== CONTROLLED_IDENTITIES[key]) fail(`unsupported ${key}`);
  }
  checkTexts(manifest);
  checkHybridInventory();
  checkLetterCalibration(manifest.products);
  const availability = deepFreeze(decodeAvailability(data.products, manifest));
  const assets = deepFreeze(decodeAssets(data.assets, manifest));
  return {
    signature: JSON.stringify([manifest, availability, assets]),
    // No bundled files were verified for this context.
    context: buildValidatedContext(manifest, { verifiedFiles: 0, totalBytes: 0 }),
    availability, assets,
  };
}

/** Production builds always use the API, whatever the variable says. */
export function catalogMode(env: Env): CatalogSource['mode'] {
  return env.DEV === true && env.VITE_CATALOG_SOURCE === 'fixture' ? 'fixture' : 'api';
}

export function createCatalogSource(
  env: Env = import.meta.env,
  { loadBundled = () => loadControlledData(createBrowserByteProvider()), ...overrides }:
    Partial<ApiClientOptions> & { readonly loadBundled?: CatalogSource['loadBundled'] } = {},
): CatalogSource {
  const mode = catalogMode(env);
  const baseUrl = typeof env.VITE_API_BASE_URL === 'string' ? env.VITE_API_BASE_URL.trim() : '';
  const api = baseUrl ? createApiClient({ baseUrl, ...overrides }) : null;
  let explained = false;
  return {
    mode, loadBundled,
    async fetchLatest(timeoutMs) {
      if (!api) {
        if (!explained) console.error('VITE_API_BASE_URL is empty, so the catalog API cannot be reached. Showing the bundled catalog; orders are disabled.');
        explained = true;
        return { ok: false };
      }
      // `no-cache` still uses the ETag, but always asks the server first.
      const result = await api.request('GET', '/catalog/active', undefined, { anonymous: true, cache: 'no-cache', timeoutMs });
      if (!result.ok) return { ok: false };
      try {
        return { ok: true, data: decodeCatalog(result.body) };
      } catch (error) {
        console.warn('The catalog API answered with data this app does not support:', error instanceof Error ? error.message : error);
        return { ok: false };
      }
    },
  };
}
