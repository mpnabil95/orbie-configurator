import type {
  CatalogProjection,
  Product,
} from '../../../domain/controlledData';
import { offeredDesignId, visibleProducts } from '../../../application/catalogAvailability';
import { useAvailability } from '../../catalog/catalogContext';
import StockLabel from '../../catalog/StockLabel';
import { canBeBase } from '../../../domain/semanticGraph';
import { productVisualPath } from '../catalog/catalogView';
import type { SemanticDesignState } from '../../../domain/semanticState';
import type { StudioRoleTab } from '../../../application/studioController';
import { formatSimulatedIdr, localizeProductName } from '../../format/display';
import type { Locale } from '../../i18n';
import { studioWorkspace } from '../../i18n/studioWorkspace';
import type { SiteCopy } from '../../i18n/id';
import { StudioPanelHeaderMarks } from './StudioOrnaments';

const TAB_TYPES: readonly StudioRoleTab[] = ['base', 'connector', 'chain', 'charm'];

export default function CatalogPanel({
  copy,
  locale,
  catalog,
  designState,
  activeTab,
  candidateId,
  target,
  charmMode,
  onCharmMode,
  children,
  lichera,
  onTabChange,
  onPick,
}: {
  readonly copy: SiteCopy;
  readonly locale: Locale;
  readonly catalog: CatalogProjection;
  readonly designState: SemanticDesignState;
  readonly activeTab: StudioRoleTab;
  readonly candidateId?: string;
  readonly target: React.ReactNode;
  readonly charmMode: 'resin' | 'metal';
  readonly onCharmMode: (mode: 'resin' | 'metal') => void;
  readonly lichera?: React.ReactNode;
  readonly children: React.ReactNode;
  readonly onTabChange: (tab: StudioRoleTab) => void;
  readonly onPick: (product: Product) => void;
}) {
  const catalogCopy = copy.studio.catalog;
  const availability = useAvailability();
  const offered = visibleProducts(catalog, availability);
  const productsFor = (role: StudioRoleTab) => offered.filter(product =>
    role === 'base' ? canBeBase(product) : product.role === role);
  const visibleItems = productsFor(activeTab);

  return (
    <section
      aria-labelledby="studio-catalog-title"
      className="studio-panel studio-catalog flex min-h-0 flex-col"
    >
      <h2 id="studio-catalog-title" className="studio-panel-title"><StudioPanelHeaderMarks index="01" />{catalogCopy.title}</h2>
      <div className="studio-segments mx-3 mb-2 grid grid-cols-4" role="group" aria-labelledby="studio-catalog-title">
        {TAB_TYPES.map((type) => {
          const selected = activeTab === type;
          return (
            <button
              key={type}
              type="button"
              aria-pressed={selected}
              onClick={() => onTabChange(type)}
              className="studio-segment"
            >
              {catalogCopy.tabs[type]}
            </button>
          );
        })}
      </div>

      {activeTab === 'charm' && <div className="flex gap-2 px-3 pb-2">
        {(['resin', 'metal'] as const).map(mode => <button key={mode} type="button"
          className="studio-button studio-pill"
          aria-pressed={mode === charmMode} onClick={() => onCharmMode(mode)}>{studioWorkspace[locale][mode]}</button>)}
      </div>}
      {target}
      <div className="studio-scroll flex min-h-0 flex-1 flex-col gap-2 px-3 py-2">
        {activeTab === 'charm' && charmMode === 'resin' && lichera}
        {(activeTab !== 'charm' || charmMode === 'metal') && visibleItems.filter(product => !product.series).map(product => {
          const active = designState.instances.some(instance =>
            instance.productId === product.id &&
            (activeTab === 'base'
              ? instance.id === 'instance-base'
              : instance.id !== 'instance-base' &&
                catalog.productById[instance.productId].role === activeTab));
          const isChain = product.role === 'chain';
          const slotCount = product.anchors.filter(anchor => anchor.anchorRole === 'decorative-slot').length;
          return (
            <button
              key={product.id}
              type="button"
              data-product-card={product.id}
              aria-pressed={candidateId === product.id}
              disabled={!offeredDesignId(product, availability)}
              onClick={() => onPick(product)}
              className="studio-product w-full px-3 py-2.5 text-left"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 flex items-center gap-2">
                  <span className="studio-card-badge inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-chrome-silver" data-role={product.role} aria-hidden="true">
                    <img src={productVisualPath(product)} alt="" width={26} height={26} />
                  </span>
                  <span>
                    <span className="block text-sm font-medium leading-snug text-deep-ink">
                      {localizeProductName(product, locale)}
                    </span>
                    <span className="mt-1 block text-[13px] font-semibold tabular-nums text-deep-ink">
                      {formatSimulatedIdr(product.unitPriceIdr)}
                    </span>
                  </span>
                </span>
                {active && (
                  <span className="shrink-0 rounded-pill bg-status-success px-3 py-0.5 text-[11px] font-semibold text-deep-ink">
                    {catalogCopy.active}
                  </span>
                )}
              </span>

              <span className="mt-2 flex flex-wrap items-center gap-2">
                {isChain && (
                  <span className="inline-flex items-center rounded-pill border border-chrome-silver bg-paper-white px-3 py-0.5 text-[11px] font-medium text-deep-ink/75">
                    {copy.catalogPage.capacityLabel}: {slotCount}
                  </span>
                )}
                <StockLabel productId={product.id} />
              </span>
            </button>
          );
        })}
      </div>

      {children}
    </section>
  );
}
