import { createContext, useContext } from 'react';
import type { CatalogAvailability } from '../../application/catalogPorts';
import type { ReadyCatalog } from '../../application/catalogStore';
import type { CatalogProjection, ValidatedReferenceContext } from '../../domain/controlledData';

export interface CatalogHandle extends ReadyCatalog {
  /** Resolves true once the server confirmed the catalog. */
  readonly refresh: () => Promise<boolean>;
}

/** Null when a page is rendered on its own, without a catalog source: nothing is archived, counted or blocked. */
export const CatalogContext = createContext<CatalogHandle | null>(null);

export const useCatalogHandle = () => useContext(CatalogContext);

export function useAvailability(): CatalogAvailability | null {
  return useContext(CatalogContext)?.availability ?? null;
}

/** For 3D views only: it stays the same object while just names, prices or stock change. */
export function useSceneContext(context: ValidatedReferenceContext): ValidatedReferenceContext {
  return useContext(CatalogContext)?.sceneContext ?? context;
}

export function useSceneCatalog(catalog: CatalogProjection): CatalogProjection {
  return useContext(CatalogContext)?.sceneContext.catalog ?? catalog;
}
