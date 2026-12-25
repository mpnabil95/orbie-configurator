import type { Diagnostic, ValidatedReferenceContext } from '../domain/controlledData';

/** Sales data kept apart from the catalog projection and never stored in a design. */
export interface ProductAvailability {
  readonly archived: boolean;
  /** Null when stock is not counted. */
  readonly stockQty: number | null;
  readonly preorder: boolean;
  readonly leadTimeDays: number | null;
  readonly archivedColorIds: readonly string[];
}

export type CatalogAvailability = Readonly<Record<string, ProductAvailability>>;

export interface ModelAsset {
  /** Null when the server cannot offer the file. */
  readonly url: string | null;
  readonly sha256: string;
  readonly byteSize: number;
}

/** Keyed by the model path in the catalog. */
export type ModelAssets = Readonly<Record<string, ModelAsset>>;

export interface CatalogData {
  readonly context: ValidatedReferenceContext;
  readonly availability: CatalogAvailability;
  readonly assets: ModelAssets;
  /** Equal signatures mean equal content. */
  readonly signature: string;
}

export type CatalogFetchResult =
  | { readonly ok: true; readonly data: CatalogData }
  | { readonly ok: false };

export type BundledCatalog =
  | { readonly status: 'READY'; readonly context: ValidatedReferenceContext }
  | { readonly status: 'BLOCKED'; readonly diagnostics: readonly Diagnostic[] };

export interface CatalogSource {
  /** `fixture` is for offline development and never asks the server. */
  readonly mode: 'api' | 'fixture';
  /** Never rejects. Anything but a complete, valid answer is a failure. */
  fetchLatest(timeoutMs: number): Promise<CatalogFetchResult>;
  loadBundled(): Promise<BundledCatalog>;
}

export interface PreparedModels {
  /** Identifies the replaced models; empty when every model is the bundled one. */
  readonly key: string;
  /** Use the prepared files for every model loaded from now on. */
  activate(): void;
}

export interface ModelPreparer {
  /** Never rejects. A model that cannot be verified stays the bundled one. */
  prepare(assets: ModelAssets): Promise<PreparedModels>;
}
