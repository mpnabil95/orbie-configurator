import { useEffect, useSyncExternalStore } from 'react';
import type { CatalogSnapshot, CatalogStore } from '../../application/catalogStore';

/** Keeps the catalog up to date while the page is visible. */
export function useCatalogStore(store: CatalogStore): CatalogSnapshot {
  useEffect(() => {
    const onVisibility = () => store.setVisible(document.visibilityState === 'visible');
    onVisibility();
    store.start();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', store.online);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', store.online);
      store.stop();
    };
  }, [store]);
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
