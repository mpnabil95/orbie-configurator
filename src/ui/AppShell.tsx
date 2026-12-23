import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import type { ValidatedReferenceContext } from '../domain/controlledData';
import SiteLayout from './layout/SiteLayout';
import Beranda from './pages/Beranda';
import DesainTersimpan from './pages/DesainTersimpan';
import Katalog from './pages/Katalog';
import NotFound from './pages/NotFound';
import Studio from './pages/Studio';
import { useStudioController } from './studio/useStudioController';

function ScrollAndHashManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      if (id) {
        const timer = window.setTimeout(() => {
          document.getElementById(id)?.scrollIntoView({ block: 'start' });
        }, 60);
        return () => window.clearTimeout(timer);
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    return undefined;
  }, [pathname, hash]);

  return null;
}

/**
 * Router-agnostic route tree. Exported separately so Node SSR tests can wrap it
 * in MemoryRouter without adding jsdom or Testing Library.
 */
export function AppRoutes({ context }: { readonly context: ValidatedReferenceContext }) {
  const studio = useStudioController(context);
  return (
    <>
      <ScrollAndHashManager />
      <Routes>
        <Route element={<SiteLayout componentCount={context.catalog.selectableCards.length} />}>
          <Route index element={<Beranda context={context} />} />
          <Route path="katalog" element={<Katalog context={context} />} />
          <Route path="desain-tersimpan" element={<DesainTersimpan />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="studio" element={<Studio context={context} studio={studio} />} />
      </Routes>
    </>
  );
}

export default function AppShell({
  context,
}: {
  readonly context: ValidatedReferenceContext;
}) {
  return <AppRoutes context={context} />;
}
