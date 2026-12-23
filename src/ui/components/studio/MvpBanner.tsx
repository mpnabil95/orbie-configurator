import type { SiteCopy } from '../../i18n/id';

/** Banner mode demonstrator MVP (Pale Warm Yellow, teks Deep Ink, reference-only). */
export default function MvpBanner({ copy }: { readonly copy: SiteCopy['studio']['banner'] }) {
  return (
    <div className="border-b border-chrome-silver bg-status-warning px-4 py-3 text-deep-ink sm:px-8">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="inline-flex items-center gap-2 rounded-pill border border-chrome-silver bg-paper-white/70 px-3 py-0.5 text-[11px] font-semibold leading-snug">
          <svg
            viewBox="0 0 16 16"
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
            focusable="false"
          >
            <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M8 7.2v3.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="8" cy="4.9" r="0.9" fill="currentColor" />
          </svg>
          {copy.badge}
        </span>
        <p className="text-xs font-medium leading-snug sm:text-[13px]">{copy.message}</p>
      </div>
    </div>
  );
}
