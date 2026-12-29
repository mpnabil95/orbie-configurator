import type { CatalogProjection } from '../../../domain/controlledData';
import { localizeProductName } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { workspaceCopy } from '../../i18n/workspace';

/** `catalog.selectableCards` holds the products on sale; names always come from the full catalog. */
export default function CatalogConnectorSpotlight({ catalog }: { readonly catalog: CatalogProjection }) {
  const { locale } = useLocale();
  const copy = workspaceCopy[locale];
  const connectors = catalog.selectableCards.filter(product => product.role === 'connector');
  if (!connectors.length) return null;
  const name = (id: string) => localizeProductName(catalog.productById[id], locale);
  const guide = copy.connectorGuide
    .replaceAll('{connectors}', () => new Intl.ListFormat(locale).format(connectors.map(product => name(product.id))))
    .replaceAll('{splitRing}', () => name('connector-03-split-ring'))
    .replaceAll('{figure8}', () => name('connector-02-figure-8'));
  return (
    <section data-aos="up" aria-labelledby="connector-guide-title" className="catalog-glass mt-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 rounded-2xl px-4 py-3">
      <h3 id="connector-guide-title" className="text-sm font-bold text-deep-ink">{copy.connectors}</h3>
      <p className="min-w-[min(100%,22rem)] flex-1 text-sm leading-relaxed text-[#44485E]">{guide}</p>
    </section>
  );
}
