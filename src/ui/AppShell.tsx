import type { DesignRepository } from '../persistence/designRepository';
import type { SceneAdapterHandle } from '../scene/SceneAdapter';
import type { CloudServices } from '../application/cloudPorts';
import AccountBanner from './components/account/AccountBanner';
import LoginDialog from './components/account/LoginDialog';
import CloudDesigns from './components/saved/CloudDesigns';
import MigrationDialog from './components/account/MigrationDialog';
import PersistenceDialogs from './components/saved/PersistenceDialogs';
import { visibleProducts } from '../application/catalogAvailability';
import { useAvailability } from './catalog/catalogContext';
import { ROUTE_PATHS } from './config/routes';
import { useLocale } from './i18n/localeContext';
import { captureThumbnail } from './studio/captureThumbnail';
import type { SaveOptions } from '../application/studioPersistenceController';
import { useEffect, useRef } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import type { ValidatedReferenceContext } from '../domain/controlledData';
import SiteLayout from './layout/SiteLayout';
import Akun from './pages/Akun';
import Beranda from './pages/Beranda';
import Daftar from './pages/Daftar';
import DesainBersama from './pages/DesainBersama';
import DesainTersimpan from './pages/DesainTersimpan';
import Katalog from './pages/Katalog';
import Masuk from './pages/Masuk';
import NotFound from './pages/NotFound';
import VerifikasiEmail from './pages/VerifikasiEmail';
import Studio from './pages/Studio';
import { cloudCopy } from './i18n/cloud';
import { AccountContext } from './studio/accountContext';
import { useAccount } from './studio/useAccount';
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
export function AppRoutes({ context, repository, cloud = null }: {
  readonly context: ValidatedReferenceContext;
  readonly repository?: DesignRepository;
  readonly cloud?: CloudServices | null;
}) {
  const studio = useStudioController(context, repository);
  const { controller } = studio;
  const componentCount = visibleProducts(context.catalog, useAvailability()).length;
  const account = useAccount(cloud, studio, context);
  const accountController = account?.controller;
  const scene = useRef<SceneAdapterHandle>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { copy, locale } = useLocale();
  const prefix = copy.persistence.defaultName;
  const options: SaveOptions = {
    defaultNames: { 1: prefix + ' 1', 2: prefix + ' 2', 3: prefix + ' 3', 4: prefix + ' 4', 5: prefix + ' 5' },
    fallbackName: cloudCopy[locale].fallbackName,
    capture: () => captureThumbnail(scene.current),
  };
  async function navigateOnOpen(action: Promise<boolean>) {
    if (await action) navigate(ROUTE_PATHS.studio);
  }

  useEffect(() => {
    if (pathname !== ROUTE_PATHS.saved && pathname !== ROUTE_PATHS.studio) return;
    const refresh = () => { void controller.refresh(); };
    refresh();
    const onFocus = accountController ? () => { void accountController.verify().then(refresh); } : refresh;
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [pathname, controller, accountController]);
  return (
    <AccountContext value={account}>
      <ScrollAndHashManager />
      <Routes>
        <Route element={<SiteLayout componentCount={componentCount} />}>
          <Route index element={<Beranda context={context} />} />
          <Route path="katalog" element={<Katalog context={context} />} />
          <Route path="desain-tersimpan" element={account && studio.session.remote
            ? <CloudDesigns studio={studio} account={account} catalog={context.catalog} onOpen={target => void navigateOnOpen(controller.open(target))} />
            : <DesainTersimpan studio={studio} catalog={context.catalog} onOpen={target => void navigateOnOpen(controller.open(target))} />} />
          <Route path={ROUTE_PATHS.shared} element={<DesainBersama context={context} cloud={cloud}
            onCopy={(design, name) => void navigateOnOpen(controller.openCopy(design, name))} />} />
          <Route path={ROUTE_PATHS.login} element={account ? <Masuk account={account} /> : <NotFound />} />
          <Route path={ROUTE_PATHS.register} element={account ? <Daftar account={account} /> : <NotFound />} />
          <Route path={ROUTE_PATHS.verifyEmail} element={account ? <VerifikasiEmail account={account} /> : <NotFound />} />
          <Route path={ROUTE_PATHS.account} element={account ? <Akun account={account} /> : <NotFound />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="studio" element={<Studio context={context} studio={studio} scene={scene} options={options} />} />
      </Routes>
      <PersistenceDialogs studio={studio} options={options} onComplete={navigateOnOpen} />
      {account && <>
        <LoginDialog account={account} />
        <MigrationDialog account={account} />
        <AccountBanner account={account} />
      </>}
    </AccountContext>
  );
}

export default function AppShell({
  context,
  cloud,
}: {
  readonly context: ValidatedReferenceContext;
  readonly cloud?: CloudServices | null;
}) {
  return <AppRoutes context={context} cloud={cloud} />;
}
