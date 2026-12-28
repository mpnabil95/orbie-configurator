import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useLocale } from '../i18n/localeContext';
import { ROUTE_PATHS } from '../config/routes';
import AccountMenu from '../components/account/AccountMenu';
import { OrbieLogo } from './OrbieLogo';

const NAV_ITEMS = [
  { key: 'home', to: ROUTE_PATHS.home, end: true },
  { key: 'studio', to: ROUTE_PATHS.studio, end: false },
  { key: 'catalog', to: ROUTE_PATHS.catalog, end: false },
  { key: 'saved', to: ROUTE_PATHS.saved, end: false },
] as const;

const LOCALES = [
  { code: 'id', label: 'ID' },
  { code: 'en', label: 'EN' },
] as const;

const NAV_TRANSITION =
  'transition-[width,max-width,margin,height,padding,border-radius,box-shadow,border-color,background-color,backdrop-filter,grid-template-rows,opacity,visibility] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'

/**
 * Top Navigation Bar resmi ORBIÉ — DESIGN.md §6.0.
 * State atas: full-width 76 px dengan border bawah tipis.
 * State scroll: floating rounded rectangle yang menyusut halus; menu mobile memakai drawer.
 */
export default function Navbar() {
  const { locale, setLocale, copy } = useLocale()
  const nav = copy.nav
  const location = useLocation()
  const inStudio = location.pathname === ROUTE_PATHS.studio
  const menuId = useId()
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const [isScrolled, setIsScrolled] = useState(
    () => typeof window !== 'undefined' && window.scrollY > 32,
  )
  const [menuOpen, setMenuOpen] = useState(false)
  const locationSignature = `${location.pathname}${location.search}`
  const [lastLocationSignature, setLastLocationSignature] = useState(locationSignature)

  if (locationSignature !== lastLocationSignature) {
    setLastLocationSignature(locationSignature)
    setMenuOpen(false)
  }

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 32)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 1024) setMenuOpen(false)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const handleWrapperKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && menuOpen) {
      setMenuOpen(false)
      menuButtonRef.current?.focus()
    }
  }

  const shellState = isScrolled
    ? 'mt-3 w-[calc(100%-24px)] max-w-[1080px] lg:mt-4 lg:w-[calc(100%-48px)] xl:max-w-[1280px]'
    : 'mt-0 w-full max-w-none'

  const headerState = isScrolled
    ? 'h-[56px] lg:h-[60px] rounded-[16px] lg:rounded-[20px] border-chrome-silver bg-white/[0.94] backdrop-blur-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_10px_28px_rgba(37,36,58,0.08)]'
    : 'h-[68px] lg:h-[72px] xl:h-[76px] rounded-none border-x-transparent border-t-transparent border-b-chrome-silver bg-white/95 shadow-none'

  const innerState = isScrolled
    ? 'max-w-none px-3 lg:px-6'
    : 'max-w-[1600px] 2xl:max-w-[1800px] px-6 lg:px-10 xl:px-12'

  const logoHeight = isScrolled ? 'h-7' : 'h-8 lg:h-9 xl:h-10'
  const desktopNavSpacing = isScrolled ? 'gap-0.5 p-0.5' : 'gap-1 p-1'
  const desktopLinkSpacing = isScrolled
    ? 'px-3 py-1.5 text-[13px]'
    : 'px-4 py-2 text-sm xl:text-[15px]'
  const desktopCtaSpacing = isScrolled
    ? 'px-4 py-2 text-sm'
    : 'h-11 px-6 text-[14px]'

  return (
    <>
      <div aria-hidden="true" className="h-[68px] lg:h-[72px] xl:h-[76px]" />

      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center"
        onKeyDown={handleWrapperKeyDown}
      >
        <div className={`${NAV_TRANSITION} ${shellState}`}>
          <header
            className={`pointer-events-auto w-full border ${NAV_TRANSITION} ${headerState}`}
          >
            <div
              className={`mx-auto flex h-full w-full flex-nowrap items-center justify-between gap-3 lg:grid lg:grid-cols-[1fr_auto_1fr] ${NAV_TRANSITION} ${innerState}`}
            >
              <Link
                to={ROUTE_PATHS.home}
                aria-label={copy.footer.logoAria}
                className="orbie-logo-clear-space -ml-[15px] inline-flex shrink-0 items-center rounded-card font-display text-[20px] xl:-ml-[17px] lg:col-start-1 lg:row-start-1 lg:justify-self-start"
              >
                <OrbieLogo
                  src={`${import.meta.env.BASE_URL}image/header-nav.png`}
                  className={`${logoHeight} w-auto object-contain transition-[height,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none`}
                />
              </Link>

              <nav
                aria-label={nav.aria}
                className={`hidden lg:order-none lg:col-start-2 lg:row-start-1 lg:flex lg:w-auto lg:flex-nowrap lg:items-center lg:justify-center lg:justify-self-center rounded-pill border border-chrome-silver bg-paper-white ${desktopNavSpacing} ${NAV_TRANSITION}`}
              >
                {NAV_ITEMS.map((item) => (
                  <NavLink
                    key={item.key}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `whitespace-nowrap rounded-pill border font-medium transition-colors ${desktopLinkSpacing} ${
                        isActive
                          ? 'border-bubblegum-pink bg-soft-pink text-deep-ink'
                          : 'border-transparent text-deep-ink/70 hover:bg-frost-white hover:text-deep-ink'
                      }`
                    }
                  >
                    {nav[item.key]}
                  </NavLink>
                ))}
              </nav>

              <div className="flex items-center gap-2 lg:col-start-3 lg:row-start-1 lg:justify-self-end lg:gap-3">
                <div
                  role="group"
                  aria-label={nav.language}
                  className="inline-flex rounded-pill border border-chrome-silver bg-frost-white p-1"
                >
                  {LOCALES.map(({ code, label }) => {
                    const active = locale === code
                    return (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setLocale(code)}
                        className={`rounded-pill border px-3 py-1 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-bubblegum-pink bg-soft-pink text-deep-ink'
                            : 'border-transparent text-deep-ink/70 hover:text-deep-ink'
                        }`}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>

                <AccountMenu />

                {!inStudio && <Link
                  to={ROUTE_PATHS.studio}
                  className={`orbie-btn orbie-btn--pink hidden lg:inline-flex ${desktopCtaSpacing}`}
                >
                  {nav.cta}
                </Link>}

                <button
                  ref={menuButtonRef}
                  type="button"
                  aria-label={menuOpen ? nav.closeMenu : nav.openMenu}
                  aria-expanded={menuOpen}
                  aria-controls={menuId}
                  onClick={() => setMenuOpen((open) => !open)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pill border border-chrome-silver bg-paper-white text-deep-ink transition-colors hover:bg-frost-white lg:hidden"
                >
                  {menuOpen ? (
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="M4 7h16M4 12h16M4 17h16" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </header>

          <div
            id={menuId}
            aria-hidden={!menuOpen}
            className={`lg:hidden ${
              menuOpen
                ? 'visible mt-2 grid grid-rows-[1fr] opacity-100'
                : 'invisible mt-0 grid grid-rows-[0fr] opacity-0'
            } ${isScrolled ? 'mx-0' : 'mx-3'} transition-[grid-template-rows,opacity,visibility,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none`}
          >
            <div className="overflow-hidden">
              <div className="pointer-events-auto rounded-[16px] border border-chrome-silver bg-white/95 p-3 shadow-[0_10px_28px_rgba(37,36,58,0.1)]">
                {!inStudio && <Link
                  to={ROUTE_PATHS.studio}
                  onClick={() => setMenuOpen(false)}
                  className="orbie-btn orbie-btn--pink mb-3 w-full px-4 py-3 text-sm"
                >
                  {nav.cta}
                </Link>}

                <nav aria-label={nav.aria}>
                  <ul className="flex flex-col gap-1">
                    {NAV_ITEMS.map((item) => (
                      <li key={item.key}>
                        <NavLink
                          to={item.to}
                          end={item.end}
                          onClick={() => setMenuOpen(false)}
                          className={({ isActive }) =>
                            `flex min-h-[44px] w-full items-center rounded-[14px] border px-4 py-2.5 text-sm font-medium transition-colors ${
                              isActive
                                ? 'border-bubblegum-pink bg-soft-pink text-deep-ink'
                                : 'border-transparent text-deep-ink/75 hover:bg-frost-white hover:text-deep-ink'
                            }`
                          }
                        >
                          {nav[item.key]}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
