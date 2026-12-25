import { Link } from 'react-router-dom'
import { CapsuleButton, Pill, Sparkle } from '../components/shared/primitives'
import { ROUTE_PATHS } from '../config/routes'
import { useLocale } from '../i18n/localeContext'

/** Halaman 404 di dalam SiteLayout (Navbar + Footer). */
export default function NotFound() {
  const { copy } = useLocale()
  const page = copy.notFound

  return (
    <div className="relative overflow-hidden bg-frost-white">
      <div aria-hidden="true" className="canvas-grid pointer-events-none absolute inset-0 opacity-50" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-10 h-96 w-96 -translate-x-1/2 rounded-full"
        style={{ background: 'radial-gradient(closest-side, rgb(189 169 255 / 0.22), transparent)' }}
      />

      <section data-aos="up" className="relative mx-auto flex w-full max-w-[1240px] flex-col items-center px-4 py-20 text-center sm:px-6 md:py-28 lg:px-8">
        <Pill tone="lilac" className="font-display">
          {page.eyebrow}
        </Pill>

        <div className="relative mt-6">
          <span
            aria-hidden="true"
            className="select-none font-display text-[112px] font-bold leading-none tracking-[-0.05em] text-transparent tabular-nums [-webkit-text-stroke:2px_#B8C3D5] sm:text-[168px]"
          >
            404
          </span>
          <Sparkle className="absolute -right-4 top-2 h-7 w-7 text-bubblegum-pink sm:-right-8 sm:h-9 sm:w-9" />
          <Sparkle className="absolute -left-3 bottom-4 h-5 w-5 text-ice-cyan sm:-left-7 sm:h-6 sm:w-6" />
        </div>

        <h1 className="mt-6 max-w-2xl font-display text-[30px] font-bold leading-[1.05] tracking-[-0.02em] text-deep-ink sm:text-4xl">
          {page.title}
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-muted">{page.body}</p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <CapsuleButton to={ROUTE_PATHS.home} variant="primary-save">
            {page.home}
          </CapsuleButton>
          <CapsuleButton to={ROUTE_PATHS.studio} variant="primary-add">
            {page.studio}
          </CapsuleButton>
        </div>

        <Link
          to={ROUTE_PATHS.catalog}
          className="mt-6 rounded text-sm font-medium text-ink-muted underline-offset-4 hover:text-deep-ink hover:underline"
        >
          {copy.nav.catalog}
        </Link>
      </section>
    </div>
  )
}
