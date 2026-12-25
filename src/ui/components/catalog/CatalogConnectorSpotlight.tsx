import { useLocale } from '../../i18n/localeContext';
import { workspaceCopy } from '../../i18n/workspace';

export default function CatalogConnectorSpotlight() {
  const { locale } = useLocale();
  const copy = workspaceCopy[locale];
  return (
    <section data-aos="up" aria-labelledby="connector-guide-title" className="rounded-panel border border-lilac bg-frost-white p-6">
      <h2 id="connector-guide-title" className="font-display text-xl font-bold text-deep-ink">{copy.connectors}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-deep-ink/80">{copy.connectorGuide}</p>
    </section>
  );
}
