import { useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import CatalogNotice from '../catalog/CatalogNotice';
import { useLocale } from '../i18n/localeContext';
import Footer from './Footer';
import Navbar from './Navbar';
import { useScrollReveal } from './useScrollReveal';

export default function SiteLayout({ componentCount }: { readonly componentCount: number }) {
  const { locale } = useLocale();
  const { pathname } = useLocation();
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
      <CatalogNotice />
      <main id="main" tabIndex={-1} className="flex-1">
        <Outlet />
      </main>
      <Footer componentCount={componentCount} />
    </div>
  );
}
