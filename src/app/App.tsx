import { BrowserRouter } from 'react-router-dom';
import { LocaleProvider } from '../ui/i18n/LocaleProvider';
import { lazy, Suspense } from 'react';
import type { BootstrapResult, ValidatedReferenceContext } from '../domain/controlledData';
import { createCatalogStore } from '../application/catalogStore';
import { createCatalogSource } from '../data/catalogSource';
import { createModelOverrides } from '../data/modelOverrides';
import CatalogLoading from '../ui/catalog/CatalogLoading';
import CatalogProvider from '../ui/catalog/CatalogProvider';
import { useCatalogStore } from '../ui/catalog/useCatalogStore';
import { createCloudServices } from '../data/cloudServices';

export type AppBootstrapState =
  | { readonly kind: 'pending' }
  | { readonly kind: 'READY'; readonly context: ValidatedReferenceContext }
  | { readonly kind: 'BLOCKED'; readonly result: Extract<BootstrapResult, { status: 'BLOCKED' }> };

/** Internal bootstrap view (WP-1). NOT the customer configurator workspace (WP-5). */
export function BootstrapView({ state }: { state: AppBootstrapState }) {
  if (state.kind === 'pending') {
    return (
      <main className="foundation-page">
        <section className="foundation-card" aria-labelledby="bootstrap-title">
          <div className="foundation-eyebrow">INTERNAL ENGINEERING WORKSPACE</div>
          <h1 id="bootstrap-title">Verifying controlled data…</h1>
          <p className="foundation-note" role="status">
            Loading staged catalog bytes and verifying detached SHA-256 integrity.
          </p>
        </section>
      </main>
    );
  }

  if (state.kind === 'BLOCKED') {
    const first = state.result.diagnostics[0];
    return (
      <main className="foundation-page">
        <section className="foundation-card" aria-labelledby="bootstrap-title">
          <div className="foundation-eyebrow">INTERNAL ENGINEERING WORKSPACE</div>
          <h1 id="bootstrap-title">Initialization blocked</h1>
          <p className="foundation-note" role="alert">
            Controlled data failed verification. No design was loaded.
          </p>
          {first ? (
            <p className="foundation-meta">
              {first.code} · stage {first.stage}
              {first.path ? ` · ${first.path}` : ''}
            </p>
          ) : null}
          <p className="foundation-meta">Diagnostic count: {state.result.diagnostics.length}</p>
        </section>
      </main>
    );
  }

  const { context } = state;
  return (
    <main className="foundation-page">
      <section className="foundation-card" aria-labelledby="bootstrap-title">
        <div className="foundation-eyebrow">INTERNAL ENGINEERING WORKSPACE</div>
        <h1 id="bootstrap-title">Controlled data READY</h1>
        <div className="foundation-status" role="status">
          <span className="status-indicator" />
          READY — {context.catalog.identities.catalogId}@{context.catalog.identities.catalogVersion}
        </div>
        <p className="foundation-note">
          Starter {context.catalog.identities.starterId}@{context.catalog.identities.fixtureVersion} · schema v
          {context.catalog.identities.designSchemaVersion}
        </p>
        <p className="foundation-meta">
          {context.catalog.products.length} runtime products · {context.catalog.selectableCards.length} selectable
          cards · {context.integrity.verifiedFiles} files verified ({context.integrity.totalBytes} bytes) ·
          simulated starter Rp {context.starterSimulatedPriceIdr}
        </p>
      </section>
    </main>
  );
}

const AppRoutes = lazy(() => import('../ui/AppShell').then(module => ({ default: module.AppRoutes })));
const cloud = createCloudServices();
const catalogStore = createCatalogStore({ source: createCatalogSource(), models: createModelOverrides() });
const Wp4Preview = lazy(() => import('./Wp4Preview'));

export function App() {
  const catalog = useCatalogStore(catalogStore);

  if (catalog.phase === 'blocked') {
    return <BootstrapView state={{ kind: 'BLOCKED', result: { status: 'BLOCKED', diagnostics: catalog.diagnostics } }} />;
  }
  if (catalog.phase === 'ready' && typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('wp4-preview') === '1') {
    return <Suspense fallback={<p>Loading preview…</p>}><Wp4Preview context={catalog.sceneContext} /></Suspense>;
  }
  return <LocaleProvider>
    {catalog.phase === 'loading' ? <CatalogLoading /> : <Suspense fallback={<CatalogLoading />}>
      <CatalogProvider catalog={catalog} refresh={catalogStore.refresh}>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <AppRoutes context={catalog.context} cloud={cloud} />
        </BrowserRouter>
      </CatalogProvider>
    </Suspense>}
  </LocaleProvider>;
}
