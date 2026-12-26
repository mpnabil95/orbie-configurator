import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assetPaths } from '../domain/catalogProjection';
import type { AllowedColor, Manifest, Product } from '../domain/controlledData';
import inventory from '../data/fixtures/real-assets-v1/detached-checksums-wp1.json';

const manifestText = readFileSync(
  resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json'), 'utf8');

type Editable<T> = { -readonly [Key in keyof T]: T[Key] };
type EditableProduct = Omit<Editable<Product>, 'allowedColors'> & { allowedColors: Editable<AllowedColor>[] };

/** The answer of GET /api/v1/catalog/active, equal to the bundled catalog until a test edits it. */
export function catalogBody() {
  const manifest = JSON.parse(manifestText) as Manifest;
  const paths = new Set(manifest.products.flatMap(assetPaths));
  return {
    data: {
      manifest: manifest as Omit<Editable<Manifest>, 'products'> & { products: EditableProduct[] },
      starterDesignV3: structuredClone(manifest.initialSavedDesignV3) as unknown,
      assets: Object.fromEntries(inventory.files.filter(file => file.role === 'glb' && paths.has(file.repoTargetPath.slice('public/'.length))).map(file => [
        file.repoTargetPath.slice('public/'.length),
        { url: `http://files.test/${file.sha256}.glb` as string | null, sha256: file.sha256, byteSize: file.bytes },
      ])),
      products: Object.fromEntries(manifest.products.map(({ id, series }) => [id, {
        status: 'active', collection: series ?? 'orbie-core', stockQty: null as number | null, fulfillmentType: 'ready',
        poLeadTimeDays: null as number | null, archivedColorIds: [] as string[],
      }])),
    },
  };
}

export type CatalogBody = ReturnType<typeof catalogBody>;

export function editedCatalog(edit: (data: CatalogBody['data'], product: (id: string) => EditableProduct) => void): CatalogBody {
  const body = catalogBody();
  edit(body.data, id => body.data.manifest.products.find(product => product.id === id)!);
  return body;
}
