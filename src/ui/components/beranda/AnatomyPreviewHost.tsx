import { Component, lazy, Suspense, type ReactNode } from 'react';
import type { AllowedColor, CatalogProjection, Product, ProductRole } from '../../../domain/controlledData';
import { useSceneCatalog } from '../../catalog/catalogContext';
import CatalogProductVisual from '../catalog/CatalogProductVisual';
import PartGlyph from '../shared/PartGlyph';
import RakitCharm from '../shared/RakitCharm';

const AnatomyGlbPreview = lazy(() => import('./AnatomyGlbPreview'));

class PreviewBoundary extends Component<{ readonly children: ReactNode; readonly fallback: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function AnatomyPreviewHost({ catalog, product, color, role, previewAria, loadingLabel, fallbackLabel }: {
  readonly catalog: CatalogProjection;
  readonly product: Product | undefined;
  readonly color: AllowedColor | undefined;
  readonly role: ProductRole;
  readonly previewAria: string;
  readonly loadingLabel: string;
  readonly fallbackLabel: string;
}) {
  const sceneCatalog = useSceneCatalog(catalog);
  const visual = product && <CatalogProductVisual product={product} className="h-28 w-28 object-contain" />;
  const placeholder = (label: string, failed = false) => (
    <div data-anatomy-preview={failed ? 'fallback' : 'placeholder'} className="absolute inset-0 grid content-center justify-items-center gap-3 p-4 text-center">
      {visual ?? <PartGlyph kind={role} className="h-28 w-28" />}
      <p className="inline-flex items-center gap-2 rounded-pill bg-paper-white/90 px-4 py-2 text-xs text-deep-ink" role="status">
        {!failed && <RakitCharm mini className="h-5 w-5" />}{label}
      </p>
    </div>
  );

  if (!product || !color) return placeholder(fallbackLabel, true);
  return <PreviewBoundary fallback={placeholder(fallbackLabel, true)}>
    <Suspense fallback={placeholder(loadingLabel)}>
      <AnatomyGlbPreview catalog={sceneCatalog} product={product} color={color} previewAria={previewAria}
        loadingLabel={loadingLabel} fallbackLabel={fallbackLabel} fallbackVisual={visual} />
    </Suspense>
  </PreviewBoundary>;
}
