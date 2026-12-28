import { useMemo } from 'react';
import { visibleProducts } from '../../application/catalogAvailability';
import type { ValidatedReferenceContext } from '../../domain/controlledData';
import { useAvailability, useSceneContext } from '../catalog/catalogContext';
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
  const availability = useAvailability();
  const sceneContext = useSceneContext(context);
  // What is on sale now. The anatomy section keeps its example products.
  const sold = useMemo(() => ({ ...context.catalog, selectableCards: visibleProducts(context.catalog, availability) }),
    [context, availability]);
  return (
    <div className="beranda">
      <div className="relative">
        <HeroSection context={sceneContext} catalog={sold} />
        <ComponentCarouselSection catalog={sold} starter={context.starter} />
      </div>
      <AnatomySection catalog={context.catalog} />
      <ManifestoStepsSection catalog={sold} starter={context.starter} />
      <PricingSimulationSection
        catalog={sold}
        starter={context.starter}
        starterSimulatedPriceIdr={context.starterSimulatedPriceIdr}
      />
      <FaqAccordionSection catalog={sold} />
      <CtaBannerSection catalog={sold} />
    </div>
  );
}
