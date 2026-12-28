import type { CatalogProjection } from '../../../domain/controlledData';
import type { SimulatedPricingResult } from '../../../domain/simulatedPricing';
import type { SemanticDesignState } from '../../../domain/semanticState';
import { outputAnchor } from '../../../domain/semanticGraph';
import ArchivedNotice from '../../catalog/ArchivedNotice';
import { formatSimulatedIdr, localizeColorLabel, localizeProductName, replaceTemplate } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { studioWorkspace } from '../../i18n/studioWorkspace';
import type { assemblyRows } from '../../studio/placement';

export default function CompositionSummary({ catalog, design, rows, pricing, selectedId, onSelect, onOrder }: {
  readonly catalog: CatalogProjection;
  readonly design: SemanticDesignState;
  readonly rows: ReturnType<typeof assemblyRows>;
  readonly pricing: SimulatedPricingResult;
  readonly selectedId: string | null;
  readonly onSelect: (id: string) => void;
  readonly onOrder: (trigger: HTMLButtonElement) => void;
}) {
  const { locale, copy } = useLocale();
  const labels = studioWorkspace[locale];
  const prices = new Map(pricing.ok ? pricing.perInstance.map(line => [line.instanceId, line.unitPriceIdr]) : []);
  const byParent = new Map<string | null, typeof rows>();
  for (const row of rows) {
    const siblings = byParent.get(row.parentId) ?? [];
    siblings.push(row);
    byParent.set(row.parentId, siblings);
  }

  function renderBranch(parentId: string | null) {
    const siblings = byParent.get(parentId);
    if (!siblings?.length) return null;
    const indented = parentId !== null && siblings[0].depth <= 5;
    return <ul className={indented ? 'studio-branch' : undefined}>
      {siblings.map(({ instance }) => {
        const product = catalog.productById[instance.productId];
        const finish = product.allowedColors.find(color => color.colorId === instance.colorId);
        const price = prices.get(instance.id);
        const free = product.anchors.filter(anchor => outputAnchor(product, anchor) &&
          !design.attachments.some(edge => edge.parentInstance === instance.id && edge.parentAnchor === anchor.id)).length;
        return <li key={instance.id}>
          <button type="button" data-assembly-instance={instance.id} aria-pressed={instance.id === selectedId}
            className="studio-assembly-row"
            onClick={() => onSelect(instance.id)}>
            <span className="flex min-w-0 flex-1 items-center gap-1">
              <span className="truncate" title={localizeProductName(product, locale)}>
                {localizeProductName(product, locale)}{finish && ' · ' + localizeColorLabel(finish, locale)}
              </span>
              {free > 0 && <span className="studio-port-count" title={labels.freeDescription}>
                {replaceTemplate(free === 1 ? labels.freeOne : labels.freeMany, { count: free })}
              </span>}
            </span>
            <span className="shrink-0 tabular-nums">{price === undefined ? '—' : formatSimulatedIdr(price)}</span>
          </button>
          {renderBranch(instance.id)}
        </li>;
      })}
    </ul>;
  }

  return <>
    <section aria-labelledby="studio-assembly-title" className="flex min-h-0 flex-1 flex-col">
      <h2 id="studio-assembly-title" className="studio-panel-title">{labels.assembly}</h2>
      <div className="studio-scroll studio-tree min-h-0 px-2">
        <ArchivedNotice design={design} catalog={catalog} />
        {renderBranch(null)}
      </div>
    </section>
    <section className="studio-total shrink-0 px-3 py-2" aria-label={labels.estimate}>
      <div className="flex items-baseline justify-between gap-2 text-sm font-semibold">
        <h2>{labels.estimate}</h2><span className="studio-total-value">{pricing.ok ? formatSimulatedIdr(pricing.totalIdr) : '—'}</span>
      </div>
      <details className="studio-disclosure mb-1 text-xs" data-reference-estimate="">
        <summary className="studio-info-trigger py-1" aria-label={labels.info}>{labels.reference} <span aria-hidden="true">ⓘ</span></summary>
        <p className="bottom-full rounded-card border border-chrome-silver bg-paper-white p-3">{copy.studio.banner.message}</p>
      </details>
      <button type="button" data-order-trigger="" disabled={!pricing.ok} className="studio-button studio-primary w-full"
        onClick={event => onOrder(event.currentTarget)}>{copy.order.trigger}</button>
    </section>
  </>;
}
