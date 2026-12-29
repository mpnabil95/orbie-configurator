import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { accountCopy } from '../../i18n/account';
import { cloudCopy } from '../../i18n/cloud';
import { useLocale } from '../../i18n/localeContext';
import type { AccountHandle } from '../../studio/accountContext';
import FolderCard from '../saved/FolderCard';
import { ChromeStar, SlotFlowIcon } from '../saved/icons';
import { Pill, Sparkle } from '../shared/primitives';
import RakitCharm from '../shared/RakitCharm';
import { returnPath, useSessionPending } from './authFlow';
import { AlertIcon, CloudIcon, InfoIcon, LinkIcon } from './icons';

/** The self-hosted typefaces of the design; the rest of the site keeps the system fonts. */
export const PAGE_FONTS = "font-sans [--font-display:'Space_Grotesk_Variable',ui-sans-serif,system-ui,sans-serif] [--font-sans:'Inter_Variable',ui-sans-serif,system-ui,sans-serif]";

export function Notice({ kind, children }: { readonly kind: 'error' | 'info'; readonly children: ReactNode }) {
  const Icon = kind === 'error' ? AlertIcon : InfoIcon;
  return (
    <div role={kind === 'error' ? 'alert' : 'status'}
      className={`flex items-center gap-3 rounded-[14px] px-4 py-3 text-[13.5px] font-medium leading-5 ${kind === 'error' ? 'bg-status-error text-status-error-text' : 'bg-status-success text-status-success-text'}`}>
      <Icon className="h-[18px] w-[18px] shrink-0" /><p className="min-w-0">{children}</p>
    </div>
  );
}

export function AccountTitle({ lead, accent }: { readonly lead: string; readonly accent: string }) {
  return (
    <h1 className="font-display text-[34px] font-bold leading-[1.15] tracking-[-0.02em] text-deep-ink sm:text-[42px]">
      {lead}<span className="bg-linear-to-r from-electric-blue via-[#9C76FF] to-bubblegum-pink bg-clip-text text-transparent">{accent}</span>
    </h1>
  );
}

/** Chrome stars on the corners of a hero FolderCard; the parent must be `relative`. */
export function CornerStars() {
  return <>
    <ChromeStar className="right-5 top-3 h-4 w-4" />
    <ChromeStar className="-right-3 top-8 h-6 w-6" />
    <ChromeStar className="-left-3 bottom-4 h-6 w-6" />
    <ChromeStar className="-bottom-1 left-5 h-3.5 w-3.5" />
  </>;
}

const PERK_ICONS = [CloudIcon, SlotFlowIcon, LinkIcon];

function ArtPanel({ title, perks }: { readonly title: string; readonly perks: readonly string[] }) {
  const { locale } = useLocale();
  return (
    <div className="relative min-h-[540px] overflow-hidden rounded-card border border-[#D7DDEB] bg-[linear-gradient(135deg,#FFD6E8_0%,#E7D9FF_48%,#D8F3F8_100%)] lg:order-first lg:min-h-0">
      <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/.45)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/.45)_1px,transparent_1px)] bg-size-[24px_24px]" />
      <Pill tone="lilac" className="absolute left-[18px] top-[18px]">{accountCopy[locale].badge}</Pill>
      <img src={`${import.meta.env.BASE_URL}image/cta-charm-left.webp`} alt="" width={222}
        className="absolute left-1/2 top-11 w-[222px] -translate-x-1/2 drop-shadow-[0_16px_18px_rgba(37,36,58,0.16)]" />
      <Sparkle className="absolute right-[52px] top-[70px] h-7 w-7 text-bubblegum-pink" />
      <Sparkle className="absolute left-[62px] top-[236px] h-4 w-4 text-electric-blue" />
      <div className="absolute bottom-[18px] left-[18px] max-w-[calc(100%-36px)] rounded-[14px] bg-white/92 p-[18px]">
        <h2 className="font-display text-xl font-bold leading-[1.2] text-deep-ink">{title}</h2>
        <ul className="mt-2.5 grid gap-2">
          {perks.map((perk, index) => {
            const Icon = PERK_ICONS[index];
            return <li key={perk} className="flex items-center gap-2.5 text-sm font-medium leading-[21px] text-deep-ink">
              <Icon className="h-[18px] w-[18px] shrink-0 text-electric-blue" />{perk}
            </li>;
          })}
        </ul>
      </div>
    </div>
  );
}

/** Shared frame of the sign-in and sign-up pages. Leaves for the previous page once someone is signed in. */
export function AuthPage({ account, page, children, redirectIfSignedIn = true, waitForSession = true }: {
  readonly account: AccountHandle;
  readonly page: 'login' | 'register' | 'verify';
  readonly children: ReactNode;
  readonly redirectIfSignedIn?: boolean;
  readonly waitForSession?: boolean;
}) {
  const { locale } = useLocale();
  const labels = accountCopy[locale][page];
  const { state } = useLocation();
  const { controller } = account;
  const pending = useSessionPending(account) && waitForSession;
  // A refused login must not follow the user to another page.
  useEffect(() => () => controller.dismiss(), [controller]);
  if (redirectIfSignedIn && account.state.status === 'signed-in') return <Navigate to={returnPath(state)} replace />;
  return (
    <div data-auth-page={page} className={`relative min-h-[calc(100dvh-76px)] overflow-hidden bg-orbie-light ${PAGE_FONTS}`}>
      <div className="mx-auto w-full max-w-[1140px] px-4 pb-14 pt-10 sm:px-8">
        <div data-aos="up" className="relative">
          <FolderCard variant="hero" tabWidth="250px">
            <p className="absolute left-7 top-[13px] font-display text-[11px] font-bold leading-4 tracking-[0.06em] text-ink-muted">{labels.tab}</p>
            <div className="grid gap-10 px-5 pb-7 pt-[46px] sm:px-7 lg:min-h-[648px] lg:grid-cols-[440px_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col justify-center gap-[18px] lg:pr-5">
                <div>
                  <AccountTitle lead={labels.lead} accent={labels.accent} />
                  <p className="mt-2 text-[15px] leading-6 text-ink-muted">{labels.body}</p>
                </div>
                {pending ? <p role="status" className="inline-flex items-center gap-2 text-sm font-medium">
                  <RakitCharm mini className="h-5 w-5" />{cloudCopy[locale].checking}
                </p> : children}
              </div>
              {/* After the form in the document, so small screens reach the form first. */}
              <ArtPanel title={labels.artTitle} perks={labels.perks} />
            </div>
          </FolderCard>
          <CornerStars />
        </div>
      </div>
    </div>
  );
}

export function Divider({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 text-xs font-medium leading-4 text-ink-muted before:h-px before:flex-1 before:bg-[#D7DDEB] after:h-px after:flex-1 after:bg-[#D7DDEB]">{children}</div>
  );
}

export function SubmitButton({ busy, children }: { readonly busy: boolean; readonly children: ReactNode }) {
  const { locale } = useLocale();
  return (
    <button type="submit" disabled={busy}
      className={`orbie-btn h-12 w-full text-sm ${busy ? 'bg-soft-pink text-ink-muted' : 'orbie-btn--pink shadow-[0_6px_18px_rgba(255,110,182,0.32)]'}`}>
      {busy && <RakitCharm mini className="h-5 w-5" />}
      {busy ? accountCopy[locale].busy : children}
    </button>
  );
}
