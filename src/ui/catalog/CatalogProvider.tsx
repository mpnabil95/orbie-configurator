import { useMemo, type ReactNode } from 'react';
import type { ReadyCatalog } from '../../application/catalogStore';
import { CatalogContext } from './catalogContext';

export default function CatalogProvider({ catalog, refresh, children }: {
  readonly catalog: ReadyCatalog;
  readonly refresh: () => Promise<boolean>;
  readonly children: ReactNode;
}) {
  const value = useMemo(() => ({ ...catalog, refresh }), [catalog, refresh]);
  return <CatalogContext value={value}>{children}</CatalogContext>;
}
