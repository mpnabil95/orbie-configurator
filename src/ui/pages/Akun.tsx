import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import type { AccountUser } from '../../application/cloudPorts';
import AuthField from '../components/account/AuthField';
import { AccountTitle, CornerStars, Notice, PAGE_FONTS } from '../components/account/AuthParts';
import { initials, useSessionPending } from '../components/account/authFlow';
import { LeaveIcon, PersonIcon } from '../components/account/icons';
import FolderCard from '../components/saved/FolderCard';
import { ShieldIcon } from '../components/saved/icons';
import { Pill } from '../components/shared/primitives';
import { ROUTE_PATHS } from '../config/routes';
import { accountCopy } from '../i18n/account';
import { cloudCopy } from '../i18n/cloud';
import { useLocale } from '../i18n/localeContext';
import type { AccountHandle } from '../studio/accountContext';

const outline = 'inline-flex h-[42px] items-center justify-center whitespace-nowrap rounded-pill border border-chrome-silver bg-paper-white px-5 text-sm font-semibold text-deep-ink transition-colors hover:bg-frost-white disabled:cursor-not-allowed disabled:opacity-50';
const blue = 'orbie-btn orbie-btn--blue h-[42px] px-5 text-sm';
const card = 'rounded-card border border-[#DCE0F0] bg-paper-white p-5 shadow-[0_4px_14px_rgba(37,36,58,0.03)] sm:p-6';

export default function Akun({ account }: { readonly account: AccountHandle }) {
  const { locale } = useLocale();
  const labels = accountCopy[locale].settings;
  const cloudLabels = cloudCopy[locale];
  const { state: { status, user }, controller } = account;
  const pending = useSessionPending(account);
  if (status === 'guest' && !pending) return <Navigate to={ROUTE_PATHS.login} replace state={{ from: ROUTE_PATHS.account }} />;
  return (
    <div data-account-page={pending ? 'checking' : status} className={`relative overflow-hidden bg-orbie-light ${PAGE_FONTS}`}>
      <div className="mx-auto grid w-full max-w-[1140px] gap-6 px-4 pb-14 pt-10 sm:px-8">
        <header>
          <Pill tone="lilac">{labels.eyebrow}</Pill>
          <div className="mt-2.5"><AccountTitle lead={labels.lead} accent={labels.accent} /></div>
          <p className="mt-1.5 text-[15px] leading-6 text-ink-muted">{labels.body}</p>
        </header>
        {pending ? <p role="status" className={`${card} text-sm font-medium`}>{cloudLabels.checking}</p>
          : status === 'signed-in' && user ? <Settings account={account} user={user} />
            : <section className={`${card} grid justify-items-start gap-4`}>
              <Notice kind="error">{status === 'expired' ? cloudLabels.expired : cloudLabels.unreachable}</Notice>
              {status === 'expired'
                ? <button type="button" className={blue} onClick={controller.openLogin}>{cloudLabels.signInAgain}</button>
                : <button type="button" className={blue} onClick={() => void controller.resume()}>{cloudLabels.retry}</button>}
            </section>}
      </div>
    </div>
  );
}

function Settings({ account: { cloud, state: { busy }, signOut }, user }: { readonly account: AccountHandle; readonly user: AccountUser }) {
  const { locale } = useLocale();
  const copy = accountCopy[locale];
  const labels = copy.settings;
  const count = useDesignCount(cloud, user.id);
  const personalNote = useId();
  const securityNote = useId();
  return <>
    <section aria-label={labels.profile} className="relative">
      <FolderCard variant="hero" tabWidth="250px">
        <div className="flex flex-col gap-6 px-5 pb-7 pt-[46px] sm:px-9 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-5 sm:flex-row sm:items-center">
            <div aria-hidden="true" className="h-24 w-24 shrink-0 rounded-full bg-[linear-gradient(135deg,#5263FF,#9C76FF,#FF72B6)] p-[3px]">
              <div className="grid h-full w-full place-items-center rounded-full border-3 border-paper-white bg-[linear-gradient(135deg,#FFD6E8_0%,#E7D9FF_48%,#D8F3F8_100%)] font-display text-[28px] font-bold text-deep-ink">{initials(user)}</div>
            </div>
            <div className="min-w-0 max-w-full">
              <h2 className="font-display text-2xl font-bold leading-[1.25] text-deep-ink [overflow-wrap:anywhere]">{user.name || user.email}</h2>
              <p className="mt-1.5 text-sm text-ink-muted [overflow-wrap:anywhere]">{user.email}</p>
            </div>
          </div>
          <div className="border-t border-[#E4E6F2] pt-5 lg:border-l lg:border-t-0 lg:py-2 lg:pl-6">
            <p data-design-count="" className="flex items-baseline gap-2.5 text-sm text-ink-muted">
              <span className="font-display text-4xl font-bold leading-none tabular-nums text-deep-ink">{count ?? '–'}</span>
              {count === 1 ? labels.oneDesign : labels.designs}
            </p>
            <Link to={ROUTE_PATHS.saved} className={`${outline} mt-3.5 w-full lg:w-[216px]`}>{labels.openSaved}</Link>
          </div>
        </div>
      </FolderCard>
      <CornerStars />
    </section>

    <div className="grid gap-4 lg:grid-cols-2">
      <section className={`${card} grid content-start gap-[18px]`}>
        <CardHead tone="bg-[#EEF2FF] text-electric-blue" icon={<PersonIcon className="h-4 w-4" />} title={labels.personal} body={labels.personalBody} />
        <AuthField label={copy.name} lockedValue={user.name} />
        <AuthField label={copy.email} type="email" lockedValue={user.email} hint={labels.emailHint} />
        <AuthField label={labels.whatsapp} type="tel" placeholder="0812 3456 7890" disabled />
        <div>
          <div className="flex flex-wrap gap-2.5">
            <button type="button" disabled aria-describedby={personalNote} className={blue}>{labels.save}</button>
            <button type="button" disabled aria-describedby={personalNote} className={outline}>{labels.cancel}</button>
          </div>
          <p id={personalNote} className="mt-2.5 text-xs leading-[18px] text-ink-muted">{labels.personalSoon}</p>
        </div>
      </section>
      <section className={`${card} grid content-start gap-[18px]`}>
        <CardHead tone="bg-[#F3EEFF] text-[#7A4FE0]" icon={<ShieldIcon className="h-4 w-4" />} title={labels.security} body={labels.securityBody} />
        <AuthField type="password" label={labels.current} placeholder={labels.currentPlaceholder} disabled />
        <AuthField type="password" label={labels.next} placeholder={labels.nextPlaceholder} hint={copy.passwordHint} disabled />
        <AuthField type="password" label={labels.repeat} placeholder={copy.repeatPlaceholder} disabled />
        <div>
          <button type="button" disabled aria-describedby={securityNote} className={blue}>{labels.change}</button>
          <p id={securityNote} className="mt-2.5 text-xs leading-[18px] text-ink-muted">{labels.securitySoon}</p>
        </div>
      </section>
    </div>

    <section className={`${card} flex flex-wrap items-center justify-between gap-4`}>
      <CardHead tone="bg-soft-pink text-[#C83B7D]" icon={<LeaveIcon className="h-4 w-4" />} title={labels.leave} body={labels.leaveBody} />
      <button type="button" className={outline} disabled={busy} onClick={signOut}>{cloudCopy[locale].signOut}</button>
    </section>
  </>;
}

function CardHead({ tone, icon, title, body }: { readonly tone: string; readonly icon: ReactNode; readonly title: string; readonly body: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[10px] ${tone}`}>{icon}</span>
      <div className="min-w-0">
        <h2 className="font-display text-xl font-bold leading-6 text-deep-ink">{title}</h2>
        <p className="mt-0.5 text-xs leading-[18px] text-ink-muted">{body}</p>
      </div>
    </div>
  );
}

/** Null until the server answered, and when it did not. */
function useDesignCount(cloud: AccountHandle['cloud'], userId: string): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    setCount(null);
    void cloud.designCount?.().then(result => { if (active && result.ok) setCount(result.value); });
    return () => { active = false; };
  }, [cloud, userId]);
  return count;
}
