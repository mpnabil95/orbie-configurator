import { useId, type ReactNode } from 'react';
import { Sparkle } from '../shared/primitives';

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

export function CollectibleCard({ productId, design, role, starter, media, children }: {
  readonly productId?: string;
  readonly design?: string;
  readonly role: string;
  readonly starter?: boolean;
  readonly media: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <article data-selectable-card={productId} data-lichera-design={design}
      className="catalog-collectible group relative h-full transition-transform duration-200 hover:-translate-y-1 motion-reduce:transform-none">
      <div className="h-full rounded-[22px] bg-[linear-gradient(145deg,#BDA9FF_0%,#D7DDEB_28%,#83E7F2_62%,#FF8CC6_100%)] p-[1.5px]"
        style={{ clipPath: cutCorner(FOLD) }}>
        <div className="catalog-card-surface relative flex h-full flex-col overflow-hidden rounded-[20.5px] p-4"
          style={{ clipPath: cutCorner(FOLD - 0.9) }}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_0%_0%,rgb(189_169_255/0.22),transparent_42%),radial-gradient(circle_at_100%_100%,rgb(255_140_198/0.18),transparent_46%)]" />
          <div className="relative mb-3 flex min-h-7 flex-wrap items-center gap-1.5 pr-8">
            <span className="rounded-pill border border-lilac/60 bg-white px-2 py-1 text-[10px] font-semibold uppercase text-deep-ink/75">{role}</span>
            {starter && <span data-starter-badge="true" className="rounded-pill bg-soft-pink px-2 py-1 text-[10px] font-bold text-deep-ink">STARTER</span>}
            <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-lilac/70 to-transparent" />
            <Sparkle className="size-3 text-ice-cyan" />
            <Sparkle className="size-4 text-lilac" />
          </div>
          <div className="relative mb-5">
            <div className="relative aspect-square overflow-hidden rounded-[16px] bg-[#F3F5FC] ring-1 ring-lilac/50">
              {media}
              <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[11px] border border-white/65" />
            </div>
            <span aria-hidden="true" className="absolute -bottom-4 left-1/2 grid size-8 -translate-x-1/2 place-items-center rounded-full border border-lilac/60 bg-paper-white">
              <Sparkle className="size-4 text-bubblegum-pink" />
            </span>
          </div>
          {children}
        </div>
      </div>
      <FoldedCorner />
    </article>
  );
}

export function CatalogDetailsButton({ label, name, onClick }: {
  readonly label: string;
  readonly name: string;
  readonly onClick: () => void;
}) {
  return (
    <button type="button" aria-haspopup="dialog" onClick={event => {
      event.currentTarget.focus({ preventScroll: true });
      onClick();
    }}
      className="inline-flex min-h-11 shrink-0 items-center rounded-pill border border-[#8793B2] bg-white px-3 py-1.5 text-xs font-semibold text-deep-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4553E6]">
      {label}<span className="sr-only"> {name}</span>
    </button>
  );
}
