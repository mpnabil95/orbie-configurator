import ArchivedNotice from '../../catalog/ArchivedNotice';
import type { CatalogProjection } from '../../../domain/controlledData';
import type { ChainOccupancy } from '../../../domain/occupancy';
import type { SimulatedPricingResult } from '../../../domain/simulatedPricing';
import type { SemanticDesignState } from '../../../domain/semanticState';
import { formatSimulatedIdr, localizeProductName } from '../../format/display';
import type { Locale } from '../../i18n';
import type { SiteCopy } from '../../i18n/id';

/**
 * Ringkasan Komposisi: 4 kartu metrik (Struktur, Koneksi, Charm, Slot),
 * garis aksen gradien statis, rincian harga per instans, dan total simulasi.
 */
export default function CompositionSummary({
  copy,
  locale,
  catalog,
  designState,
  chainOccupancies,
  pricing,
  starterSimulatedPriceIdr,
  onOrder,
}: {
  readonly copy: SiteCopy;
  readonly locale: Locale;
  readonly catalog: CatalogProjection;
  readonly designState: SemanticDesignState;
  readonly chainOccupancies: readonly ChainOccupancy[];
  readonly pricing: SimulatedPricingResult;
  readonly starterSimulatedPriceIdr: number;
  readonly onOrder: (trigger: HTMLButtonElement) => void;
}) {
  const summaryCopy = copy.studio.summary;

  const structureCount = designState.instances.filter((instance) => {
    const product = catalog.productById[instance.productId];
    return product !== undefined && product.role !== 'charm';
  }).length;
  const charmCount = designState.instances.filter((instance) => {
    const product = catalog.productById[instance.productId];
    return product?.role === 'charm';
  }).length;
  const slotsUsed = chainOccupancies.reduce((sum, chain) => sum + chain.occupancyCount, 0);
  const slotsCapacity = chainOccupancies.reduce((sum, chain) => sum + chain.capacity, 0);

  const stats = [
    { key: 'structure', label: summaryCopy.stats.structure, value: structureCount },
    { key: 'connections', label: summaryCopy.stats.connections, value: designState.attachments.length },
    { key: 'charms', label: summaryCopy.stats.charms, value: charmCount },
    {
      key: 'slots',
      label: summaryCopy.stats.slots,
      value: `${slotsUsed}/${slotsCapacity}`,
    },
  ];

  const lineItems = pricing.ok ? pricing.perInstance : [];

  return (
    <section data-slot-summary={`${slotsUsed}/${slotsCapacity}`}
      aria-labelledby="studio-summary-title"
      className="flex shrink-0 flex-col rounded-panel border border-chrome-silver bg-paper-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="studio-summary-title"
          className="font-display text-base font-semibold text-deep-ink"
        >
          {summaryCopy.title}
        </h2>
        <span className="text-xs text-deep-ink/70">{summaryCopy.state}</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.key}
            className="rounded-card border border-chrome-silver/70 bg-frost-white px-3 py-3"
          >
            <p className="text-[11px] font-medium leading-tight text-deep-ink/70">{stat.label}</p>
            <p className="mt-1 text-lg font-semibold leading-none tabular-nums text-deep-ink">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {chainOccupancies.length > 1 && <ul className="mt-3 text-xs">
        {chainOccupancies.map(chain => <li key={chain.chainInstanceId}>
          {chain.chainInstanceId} · {chain.occupancyCount}/{chain.capacity} {summaryCopy.stats.slots}
        </li>)}
      </ul>}
      <div className="accent-gradient mt-4 h-1 w-full rounded-pill" aria-hidden="true" />

      <ul className="mt-2 divide-y divide-chrome-silver/50">
        {lineItems.map((line) => {
          const product = catalog.productById[line.productId];
          const label = product ? localizeProductName(product, locale) : line.productId;
          return (
            <li
              key={line.instanceId}
              className="flex items-center justify-between gap-3 py-2 text-[13px] leading-snug"
            >
              <span className="min-w-0 text-deep-ink">{label}</span>
              <span className="shrink-0 font-medium tabular-nums text-deep-ink">
                {formatSimulatedIdr(line.unitPriceIdr)}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="mt-2 rounded-card border border-chrome-silver/70 bg-frost-white px-4 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-xs font-medium text-deep-ink/70">{summaryCopy.starterLabel}</span>
          <span
            data-starter-simulated-price=""
            className="font-display text-sm font-semibold tabular-nums text-deep-ink"
          >
            {formatSimulatedIdr(starterSimulatedPriceIdr)}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-chrome-silver/60 pt-2">
          <span className="text-xs font-medium text-deep-ink/70">{summaryCopy.totalLabel}</span>
          <span className="font-display text-xl font-bold tabular-nums text-deep-ink">
            {pricing.ok ? formatSimulatedIdr(pricing.totalIdr) : '—'}
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-deep-ink/70">
          {summaryCopy.disclaimer}
        </p>
      </div>
      <ArchivedNotice design={designState} catalog={catalog} />
      <button
        type="button"
        data-order-trigger=""
        disabled={!pricing.ok}
        className="orbie-btn orbie-btn--blue mt-3 w-full px-4 py-2 text-sm disabled:opacity-50"
        onClick={(event) => onOrder(event.currentTarget)}
      >
        {copy.order.trigger}
      </button>
    </section>
  );
}
