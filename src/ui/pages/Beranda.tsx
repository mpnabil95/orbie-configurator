import type { ValidatedReferenceContext } from '../../domain/controlledData';
import AnatomySection from '../components/beranda/AnatomySection';
import ComponentCarouselSection from '../components/beranda/ComponentCarouselSection';
import CtaBannerSection from '../components/beranda/CtaBannerSection';
import FaqAccordionSection from '../components/beranda/FaqAccordionSection';
import HeroSection from '../components/beranda/HeroSection';
import ManifestoStepsSection from '../components/beranda/ManifestoStepsSection';
import PricingSimulationSection from '../components/beranda/PricingSimulationSection';

/** Halaman Beranda ORBIÉ — seluruh data katalog berasal dari ValidatedReferenceContext. */
export default function Beranda({
  context,
}: {
  readonly context: ValidatedReferenceContext;
}) {
  return (
    <>
      <div className="relative overflow-hidden bg-orbie-hero-flow">
        <HeroSection context={context} />
        <ComponentCarouselSection catalog={context.catalog} starter={context.starter} />
      </div>
      <AnatomySection catalog={context.catalog} />
      <ManifestoStepsSection catalog={context.catalog} />
      <PricingSimulationSection
        catalog={context.catalog}
        starter={context.starter}
        starterSimulatedPriceIdr={context.starterSimulatedPriceIdr}
      />
      <FaqAccordionSection catalog={context.catalog} />
      <CtaBannerSection catalog={context.catalog} />
    </>
  );
}
