import { useRef } from 'react';
import { matchPath, Outlet, useLocation } from 'react-router-dom';
import { CatalogChainOrnaments } from '../components/catalog/CatalogOrnaments';
import CatalogNotice from '../catalog/CatalogNotice';
import { VaultChainOrnaments } from '../components/saved/VaultOrnaments';
import { ROUTE_PATHS } from '../config/routes';
import { useLocale } from '../i18n/localeContext';
import { useAccountHandle } from '../studio/accountContext';
import Footer from './Footer';
import Navbar from './Navbar';
import { useScrollReveal } from './useScrollReveal';

export default function SiteLayout({ componentCount }: { readonly componentCount: number }) {
  const { locale } = useLocale();
  const { pathname } = useLocation();
  // Without a cloud these addresses are a 404 page, which keeps its footer.
  const signingIn = !!useAccountHandle() && [ROUTE_PATHS.login, ROUTE_PATHS.register, ROUTE_PATHS.verifyEmail].some(path => matchPath(path, pathname));
  const root = useRef<HTMLDivElement>(null);
  useScrollReveal(root, pathname);
  return (
    <div ref={root} className="flex min-h-dvh flex-col bg-frost-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-pill focus:bg-paper-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-deep-ink"
      >
        {locale === 'en' ? 'Skip to main content' : 'Lewati ke konten utama'}
      </a>
      <Navbar />
      {matchPath(ROUTE_PATHS.saved, pathname) && <VaultChainOrnaments />}
      {matchPath(ROUTE_PATHS.catalog, pathname) && <CatalogChainOrnaments />}
      <CatalogNotice />
      <main id="main" tabIndex={-1} className="flex-1">
        <Outlet />
      </main>
      {!signingIn && <Footer componentCount={componentCount} />}
    </div>
  );
}
