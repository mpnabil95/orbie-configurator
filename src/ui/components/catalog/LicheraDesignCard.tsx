import { useId } from 'react';
import type { AllowedColor, Product } from '../../../domain/controlledData';
import { LICHERA_PRODUCT_PREFIX } from '../../../domain/controlledData';
import { formatSimulatedIdr, localizeColorLabel, replaceTemplate } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { Sparkle } from '../shared/primitives';
import type { LicheraDesign } from './licheraPhotos';

export interface OfferedDesign {
  readonly design: LicheraDesign;
  /** Letters on sale in this design, in A–Z order; never empty. */
  readonly letters: readonly Product[];
}

export const letterOf = (product: Product) => product.id.slice(LICHERA_PRODUCT_PREFIX.length).toUpperCase();

/** The wanted letter, or another one with a photo when it is off sale. */
export function letterIndex({ design, letters }: OfferedDesign, wanted: string): number {
  const index = letters.findIndex(product => letterOf(product) === wanted);
  return index >= 0 ? index : Math.max(0, letters.findIndex(product => design.photos[letterOf(product)]));
}

export const designColor = (design: LicheraDesign, product: Product): AllowedColor | undefined =>
  product.allowedColors.find(option => option.colorId === design.colorId);

/** Size of the folded corner in pixels. */
const FOLD = 44;

const cutCorner = (size: number) =>
  `polygon(0 0, calc(100% - ${size}px) 0, 100% ${size}px, 100% 100%, 0 100%)`;

function FoldedCorner() {
  const gradientId = useId();
  return (
    <svg aria-hidden="true" viewBox="0 0 44 44" width={FOLD} height={FOLD}
      className="pointer-events-none absolute right-0 top-0 overflow-visible [filter:drop-shadow(-3px_4px_4px_rgba(37,36,58,0.16))]">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#CBBBFF" />
          <stop offset="0.5" stopColor="#F3EEFF" />
          <stop offset="1" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>
      <path d="M0 0V34Q0 44 10 44H44Z" fill={`url(#${gradientId})`} stroke="#BDA9FF" strokeLinejoin="round" />
    </svg>
  );
}

/** Photo, name and price only; everything interactive lives in LicheraInspectDialog. */
export default function LicheraDesignCard({ offered, onInspect }: {
  readonly offered: OfferedDesign;
  readonly onInspect: () => void;
}) {
  const { locale, copy } = useLocale();
  const { design, letters } = offered;
  const product = letters[letterIndex(offered, design.coverLetter)];
  const letter = letterOf(product);
  const color = designColor(design, product);
  const name = color ? localizeColorLabel(color, locale) : copy.lichera.blankName;
  const photo = design.photos[letter];

  return (
    <article data-lichera-design={design.slug}
      className="group relative h-full transition duration-200 [filter:drop-shadow(0_8px_20px_rgba(37,36,58,0.07))] hover:-translate-y-1 hover:[filter:drop-shadow(0_16px_30px_rgba(82,99,255,0.18))] motion-reduce:transform-none">
      {/* The gradient shows as a border around the paper; both layers lose the folded corner. */}
      <div className="h-full rounded-[22px] bg-[linear-gradient(145deg,#BDA9FF_0%,#D7DDEB_28%,#83E7F2_62%,#FF8CC6_100%)] p-[1.5px]"
        style={{ clipPath: cutCorner(FOLD) }}>
        <div className="relative flex h-full flex-col overflow-hidden rounded-[20.5px] bg-paper-white p-4"
          style={{ clipPath: cutCorner(FOLD - 0.9) }}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_0%_0%,rgb(189_169_255/0.22),transparent_42%),radial-gradient(circle_at_100%_100%,rgb(255_140_198/0.18),transparent_46%)]" />

          <div className="relative mb-3 flex h-7 items-center gap-2 pr-10">
            <span className="rounded-pill border border-lilac/60 bg-white px-2.5 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-deep-ink/70">
              {copy.studio.roles[product.role]}
            </span>
            <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-lilac/70 to-transparent" />
            <Sparkle className="h-3 w-3 text-ice-cyan" />
            <Sparkle className="h-4 w-4 text-lilac" />
          </div>

          <div className="relative">
            <div className="relative aspect-square overflow-hidden rounded-[16px] bg-[#F3F5FC] ring-1 ring-lilac/50">
              {photo && <img src={photo} alt={replaceTemplate(copy.lichera.photoAlt, { design: name, letter })}
                width={800} height={800} loading="lazy" decoding="async"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03] motion-reduce:transform-none" />}
              <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[11px] border border-white/65" />
            </div>
            {/* Sits on the photo's edge like a small seal. */}
            <span aria-hidden="true" className="absolute -bottom-4 left-1/2 grid size-8 -translate-x-1/2 place-items-center rounded-full border border-lilac/60 bg-paper-white">
              <Sparkle className="h-4 w-4 text-bubblegum-pink" />
            </span>
          </div>

          <div aria-hidden="true" className="relative mt-4 flex items-center gap-10">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-lilac/70" />
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-lilac/70" />
          </div>

          <div className="relative flex flex-1 items-center justify-between gap-3 px-1 pb-1 pt-4">
            <div>
              <h4 className="font-display text-[17px] font-bold leading-snug tracking-[-0.01em] text-deep-ink">{name}</h4>
              {color && <p className="mt-1 font-display text-base font-bold tabular-nums text-[#5263FF]">
                {formatSimulatedIdr(product.unitPriceIdr)}
              </p>}
            </div>
            <button type="button" aria-haspopup="dialog" onClick={onInspect}
              className="shrink-0 rounded-pill border border-[#D7DDEB] bg-white px-3.5 py-1.5 text-xs font-semibold text-deep-ink transition hover:border-[#5263FF] hover:text-[#5263FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5263FF] focus-visible:ring-offset-2">
              {copy.catalogPage.inspect}<span className="sr-only"> {name}</span>
            </button>
          </div>
        </div>
      </div>
      <FoldedCorner />
    </article>
  );
}
