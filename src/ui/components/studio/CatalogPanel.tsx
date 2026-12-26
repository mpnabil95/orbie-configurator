import type {
  CatalogProjection,
  Product,
} from '../../../domain/controlledData';
import { isArchived, isColorArchived, offeredDesignId, visibleProducts } from '../../../application/catalogAvailability';
import { useAvailability } from '../../catalog/catalogContext';
import StockLabel from '../../catalog/StockLabel';
import { canBeBase } from '../../../domain/semanticGraph';
import { productVisualPath } from '../catalog/catalogView';
import type { SemanticDesignState } from '../../../domain/semanticState';
import type { StudioRoleTab } from '../../../application/studioController';
import { formatSimulatedIdr, localizeProductName } from '../../format/display';
import type { Locale } from '../../i18n';
import type { SiteCopy } from '../../i18n/id';

const TAB_TYPES: readonly StudioRoleTab[] = ['base', 'connector', 'chain', 'charm'];

export default function CatalogPanel({
  copy,
  locale,
  catalog,
  designState,
  activeTab,
  candidateId,
  candidateColorId,
  charmActions,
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
  readonly candidateColorId?: string;
  readonly charmActions?: (product: Product, colorId: string | undefined, unavailable: boolean) => React.ReactNode;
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
  const attachedProductIds = new Set(designState.instances.map((instance) => instance.productId));

  return (
    <section data-aos="fade"
      aria-labelledby="studio-catalog-title"
      className="flex flex-col rounded-panel border border-chrome-silver bg-paper-white xl:min-h-0 xl:overflow-y-auto"
    >
      <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
        <h2
          id="studio-catalog-title"
          className="font-display text-base font-semibold text-deep-ink"
        >
          {catalogCopy.title}
        </h2>
        <span className="rounded-pill border border-lilac bg-frost-white px-3 py-1 text-xs font-medium tabular-nums text-deep-ink">
          {catalogCopy.count.replace('{count}', String(offered.length))}
        </span>
      </div>

      <div className="mx-5 mb-3 flex flex-wrap gap-1 rounded-pill border border-chrome-silver/70 bg-frost-white p-1">
        {TAB_TYPES.map((type) => {
          const selected = activeTab === type;
          return (
            <button
              key={type}
              type="button"
              aria-pressed={selected}
              onClick={() => onTabChange(type)}
              className={
                selected
                  ? 'min-w-0 flex-1 rounded-pill border border-electric-blue bg-paper-white px-2 py-2 text-center text-[13px] font-semibold leading-tight tabular-nums text-deep-ink'
                  : 'min-w-0 flex-1 rounded-pill border border-transparent px-2 py-2 text-center text-[13px] font-medium leading-tight tabular-nums text-deep-ink/65 transition-colors hover:text-deep-ink'
              }
            >
              {catalogCopy.tabs[type]} ({productsFor(type).length})
            </button>
          );
        })}
      </div>

      <div className="flex flex-1 flex-col gap-2 px-5 pb-4 pt-1 xl:min-h-0 xl:overflow-y-auto">
        {activeTab === 'charm' && lichera}
        {visibleItems.filter(product => !product.series).map((product) => {
          const active = attachedProductIds.has(product.id);
          const isChain = product.role === 'chain';
          const slotCount = product.anchors.filter(
            (anchor) => anchor.anchorRole === 'decorative-slot',
          ).length;
          const colorId = candidateId === product.id && candidateColorId
            ? candidateColorId : offeredDesignId(product, availability);
          const unavailable = !colorId || isArchived(availability, product.id) ||
            isColorArchived(availability, product.id, colorId);
          const actions = activeTab === 'charm' && product.role === 'charm' && charmActions
            ? charmActions(product, colorId, unavailable) : null;
          return (
            <div key={product.id} className="grid gap-2">
            <button
              type="button"
              data-product-card={product.id}
              aria-pressed={candidateId === product.id}
              onClick={() => onPick(product)}
              className={
                candidateId === product.id
                  ? 'w-full rounded-card border border-bubblegum-pink bg-soft-pink px-4 py-3 text-left transition-colors'
                  : 'w-full rounded-card border border-chrome-silver/70 bg-paper-white px-4 py-3 text-left transition-colors hover:border-lilac hover:bg-frost-white'
              }
            >
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 flex items-center gap-2">
                  <img src={productVisualPath(product)} alt="" width={30} height={30} />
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
                <span className="inline-flex items-center rounded-pill border border-lilac bg-frost-white px-3 py-0.5 font-display text-[11px] font-semibold tracking-wide text-deep-ink">
                  {copy.studio.roles[product.role]}
                </span>
                {isChain && (
                  <span className="inline-flex items-center rounded-pill border border-chrome-silver bg-paper-white px-3 py-0.5 text-[11px] font-medium text-deep-ink/75">
                    {copy.catalogPage.capacityLabel}: {slotCount}
                  </span>
                )}
                <StockLabel productId={product.id} />
              </span>
            </button>
            {actions}
            </div>
          );
        })}
      </div>

      {children}
      <p className="border-t border-chrome-silver/70 px-5 py-4 text-xs leading-relaxed text-deep-ink/70">
        {catalogCopy.footerNote}
      </p>
    </section>
  );
}
