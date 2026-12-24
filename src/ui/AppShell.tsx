import type { DesignRepository } from '../persistence/designRepository';
import type { SceneAdapterHandle } from '../scene/SceneAdapter';
import PersistenceDialogs from './components/saved/PersistenceDialogs';
import { ROUTE_PATHS } from './config/routes';
import { useLocale } from './i18n/localeContext';
import { captureThumbnail } from './studio/captureThumbnail';
import type { SaveOptions } from '../application/studioPersistenceController';
import { useEffect, useRef } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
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
export function AppRoutes({ context, repository }: {
  readonly context: ValidatedReferenceContext;
  readonly repository?: DesignRepository;
}) {
  const studio = useStudioController(context, repository);
  const { controller } = studio;
  const scene = useRef<SceneAdapterHandle>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { copy } = useLocale();
  const prefix = copy.persistence.defaultName;
  const options: SaveOptions = {
    defaultNames: { 1: prefix + ' 1', 2: prefix + ' 2', 3: prefix + ' 3', 4: prefix + ' 4', 5: prefix + ' 5' },
    capture: () => captureThumbnail(scene.current),
  };
  async function navigateOnOpen(action: Promise<boolean>) {
    if (await action) navigate(ROUTE_PATHS.studio);
  }

  useEffect(() => {
    if (pathname !== ROUTE_PATHS.saved && pathname !== ROUTE_PATHS.studio) return;
    const refresh = () => { void controller.refresh(); };
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [pathname, controller]);
  return (
    <>
      <ScrollAndHashManager />
      <Routes>
        <Route element={<SiteLayout componentCount={context.catalog.selectableCards.length} />}>
          <Route index element={<Beranda context={context} />} />
          <Route path="katalog" element={<Katalog context={context} />} />
          <Route path="desain-tersimpan" element={<DesainTersimpan studio={studio} catalog={context.catalog} onOpen={target => void navigateOnOpen(controller.open(target))} />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="studio" element={<Studio context={context} studio={studio} scene={scene} options={options} />} />
      </Routes>
      <PersistenceDialogs studio={studio} options={options} onComplete={navigateOnOpen} />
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
