import { BrowserRouter } from 'react-router-dom';
import { LocaleProvider } from '../ui/i18n/LocaleProvider';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { BootstrapResult, ValidatedReferenceContext } from '../domain/controlledData';
import { loadControlledData } from '../data/loaders/controlledDataLoader';
import { createBrowserByteProvider } from '../data/loaders/browserByteProvider';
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
const Wp4Preview = lazy(() => import('./Wp4Preview'));

export function App() {
  const [state, setState] = useState<AppBootstrapState>({ kind: 'pending' });

  useEffect(() => {
    let cancelled = false;
    void loadControlledData(createBrowserByteProvider()).then((result) => {
      if (cancelled) return;
      setState(
        result.status === 'READY'
          ? { kind: 'READY', context: result.context }
          : { kind: 'BLOCKED', result },
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.kind === 'READY' && typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('wp4-preview') === '1') {
    return <Suspense fallback={<p>Loading preview…</p>}><Wp4Preview context={state.context} /></Suspense>;
  }
  if (state.kind === 'READY') {
    return <Suspense fallback={<BootstrapView state={state} />}>
      <LocaleProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <AppRoutes context={state.context} cloud={cloud} />
        </BrowserRouter>
      </LocaleProvider>
    </Suspense>;
  }
  return <BootstrapView state={state} />;
}
