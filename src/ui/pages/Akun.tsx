import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import type { AccountUser, CloudField } from '../../application/cloudPorts';
import AuthField from '../components/account/AuthField';
import { AccountTitle, CornerStars, Notice, PAGE_FONTS } from '../components/account/AuthParts';
import {
  checkPassword, checkProfile, initials, useFormCheck, useSessionPending, type AuthIssue,
} from '../components/account/authFlow';
import { LeaveIcon, PersonIcon } from '../components/account/icons';
import FolderCard from '../components/saved/FolderCard';
import { ShieldIcon } from '../components/saved/icons';
import { Pill } from '../components/shared/primitives';
import { ROUTE_PATHS } from '../config/routes';
import { accountCopy } from '../i18n/account';
import { cloudCopy } from '../i18n/cloud';
import { useLocale } from '../i18n/localeContext';
import type { AccountHandle } from '../studio/accountContext';
import RakitCharm from '../components/shared/RakitCharm';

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
        {pending ? <p role="status" className={`${card} inline-flex items-center gap-2 text-sm font-medium`}>
          <RakitCharm mini className="h-5 w-5" />{cloudLabels.checking}
        </p>
          : status === 'signed-in' && user ? <Settings key={user.id} account={account} user={user} />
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

function Settings({ account, user }: { readonly account: AccountHandle; readonly user: AccountUser }) {
  const { locale } = useLocale();
  const copy = accountCopy[locale];
  const labels = copy.settings;
  const count = useDesignCount(account.cloud, user.id);
  const profile = useProfileForm(account, user);
  const security = useSecurityForm(account, user);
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
              <div className="mt-2.5 flex flex-wrap gap-2">
                {user.emailVerified && <Pill tone="badge-blue">{labels.verifiedPill}</Pill>}
                {user.googleLinked && <Pill tone="badge-lilac">{labels.googlePill}</Pill>}
              </div>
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
        <form noValidate onSubmit={(event) => void profile.save(event)} className="grid gap-[18px]">
          <AuthField name="name" label={copy.name} placeholder={copy.namePlaceholder} autoComplete="name"
            value={profile.name} onChange={event => profile.editName(event.target.value)} error={profile.issue('name')} />
          <AuthField label={copy.email} type="email" lockedValue={user.email} hint={labels.emailHint} />
          <AuthField name="phoneWa" label={labels.whatsapp} type="tel" placeholder={labels.whatsappPlaceholder} autoComplete="tel"
            value={profile.phoneWa} onChange={event => profile.editPhone(event.target.value)} error={profile.issue('phoneWa')} />
          <div className="grid gap-2.5">
            <div className="flex flex-wrap gap-2.5">
              <button type="submit" disabled={profile.saving || !profile.dirty} className={blue}>{labels.save}</button>
              <button type="button" disabled={profile.saving || !profile.dirty} onClick={profile.cancel} className={outline}>{labels.cancel}</button>
            </div>
            {profile.error && <Notice kind="error">{profile.error}</Notice>}
            {profile.saved && <Notice kind="info">{labels.saved}</Notice>}
          </div>
        </form>
      </section>
      <SecurityCard account={account} user={user} form={security} />
    </div>

    <section className={`${card} flex flex-wrap items-center justify-between gap-4`}>
      <CardHead tone="bg-soft-pink text-[#C83B7D]" icon={<LeaveIcon className="h-4 w-4" />} title={labels.leave} body={labels.leaveBody} />
      <button type="button" className={outline} disabled={account.state.busy} onClick={account.signOut}>{cloudCopy[locale].signOut}</button>
    </section>
  </>;
}

function useProfileForm({ cloud, controller }: AccountHandle, user: AccountUser) {
  const { locale } = useLocale();
  const copy = accountCopy[locale];
  const [saved, setSaved] = useState({ name: user.name, phoneWa: user.phoneWa ?? '' });
  const [name, setName] = useState(user.name);
  const [phoneWa, setPhoneWa] = useState(user.phoneWa ?? '');
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { issues, reject } = useFormCheck(checkProfile);
  const dirty = name !== saved.name || phoneWa !== saved.phoneWa;
  const issue = (field: string) => issues[field] && copy.issues[issues[field]];

  function cancel() {
    setName(saved.name);
    setPhoneWa(saved.phoneWa);
    setSavedMessage(false);
    setError(null);
    reject({});
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !dirty) return;
    setSavedMessage(false);
    setError(null);
    const found = checkProfile({ name, phoneWa });
    reject(found);
    if (found.name || found.phoneWa) return;
    const nextPhone = phoneWa.trim() ? phoneWa.trim() : null;
    setSaving(true);
    const result = await cloud.updateProfile({ name: name.trim(), phoneWa: nextPhone });
    setSaving(false);
    if (!result.ok) {
      if (result.fields?.length) {
        const map: Readonly<Partial<Record<CloudField, AuthIssue>>> = {
          name: 'nameInvalid', phoneWa: 'phoneInvalid',
        };
        reject(Object.fromEntries(result.fields.map(field => [field, map[field] ?? 'nameInvalid'])));
      } else if (result.code !== 'unauthenticated') {
        setError(cloudCopy[locale].errors[result.code]);
      }
      return;
    }
    controller.applyUser(result.value);
    setSaved({ name: result.value.name, phoneWa: result.value.phoneWa ?? '' });
    setName(result.value.name);
    setPhoneWa(result.value.phoneWa ?? '');
    setSavedMessage(true);
  }
  return {
    name, phoneWa, dirty, saving, saved: savedMessage, error, issue, cancel, save,
    editName(value: string) { setName(value); setSavedMessage(false); },
    editPhone(value: string) { setPhoneWa(value); setSavedMessage(false); },
  };
}

function SecurityCard({ user, form }: {
  readonly account: AccountHandle;
  readonly user: AccountUser;
  readonly form: ReturnType<typeof useSecurityForm>;
}) {
  const { locale } = useLocale();
  const copy = accountCopy[locale];
  const labels = copy.settings;
  const hasPassword = user.hasPassword !== false;
  return (
    <section className={`${card} grid content-start gap-[18px]`}>
      <CardHead tone="bg-[#F3EEFF] text-[#7A4FE0]" icon={<ShieldIcon className="h-4 w-4" />} title={labels.security} body={labels.securityBody} />
      <form noValidate onSubmit={(event) => void form.submit(event)}
        onBlur={form.check.onBlur} onChange={form.check.onChange} className="grid gap-[18px]">
        {!hasPassword && <p className="text-sm leading-5 text-ink-muted">{labels.googleAccount}</p>}
        {hasPassword && (
          <AuthField name="currentPassword" type="password" label={labels.current} placeholder={labels.currentPlaceholder}
            autoComplete="current-password" error={form.issue('currentPassword')} disabled={form.saving} />
        )}
        <AuthField name="password" type="password" label={labels.next} placeholder={labels.nextPlaceholder}
          autoComplete="new-password" hint={copy.passwordHint} error={form.issue('password')} disabled={form.saving} />
        <AuthField name="repeat" type="password" label={labels.repeat} placeholder={copy.repeatPlaceholder}
          autoComplete="new-password" error={form.issue('repeat')} disabled={form.saving} />
        <div className="grid gap-2.5">
          <button type="submit" disabled={form.saving} className={blue}>{hasPassword ? labels.change : labels.create}</button>
          {form.error && <Notice kind="error">{form.error}</Notice>}
          {form.message && <Notice kind="info">{form.message}</Notice>}
        </div>
      </form>
    </section>
  );
}

function useSecurityForm({ cloud, controller }: AccountHandle, user: AccountUser) {
  const { locale } = useLocale();
  const labels = accountCopy[locale].settings;
  const hasPassword = user.hasPassword !== false;
  const check = useFormCheck(values => checkPassword(values, hasPassword));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const issue = (field: string) => check.issues[field] && accountCopy[locale].issues[check.issues[field]];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    setMessage(null);
    const values = check.submit(event.currentTarget);
    if (!values) return;
    setSaving(true);
    const result = await cloud.changePassword({
      ...(hasPassword ? { currentPassword: values.currentPassword } : {}),
      password: values.password,
      passwordConfirmation: values.repeat,
    });
    setSaving(false);
    if (!result.ok) {
      if (result.fields?.length) {
        const map: Readonly<Partial<Record<CloudField, AuthIssue>>> = {
          currentPassword: 'currentWrong', password: 'passwordShort', passwordConfirmation: 'passwordMismatch',
        };
        const formField = (field: CloudField) => field === 'passwordConfirmation' ? 'repeat' : field;
        check.reject(Object.fromEntries(result.fields.map(field => [formField(field), map[field] ?? 'passwordShort'])));
      } else if (result.code !== 'unauthenticated') {
        setError(cloudCopy[locale].errors[result.code]);
      }
      return;
    }
    event.currentTarget.reset();
    setMessage(hasPassword ? labels.changed : labels.created);
    await controller.verify();
  }
  return { check, issue, saving, error, message, submit };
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
