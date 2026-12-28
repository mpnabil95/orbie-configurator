import { useCallback, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthField from '../components/account/AuthField';
import { AuthPage, Divider, Notice, SubmitButton } from '../components/account/AuthParts';
import { checkRegister, useFormCheck } from '../components/account/authFlow';
import GoogleButton from '../components/account/GoogleButton';
import { ROUTE_PATHS } from '../config/routes';
import { accountCopy } from '../i18n/account';
import { cloudCopy } from '../i18n/cloud';
import { useLocale } from '../i18n/localeContext';
import type { AccountHandle } from '../studio/accountContext';

export default function Daftar({ account }: { readonly account: AccountHandle }) {
  const { locale } = useLocale();
  const { state: from } = useLocation();
  const copy = accountCopy[locale];
  const labels = copy.register;
  const { state: { busy, error, loginOpen } } = account;
  const { issues, submit, ...form } = useFormCheck(checkRegister);
  const [unavailable, setUnavailable] = useState(false);
  const onGoogle = useCallback(() => setUnavailable(false), []);
  const issue = (name: string) => issues[name] && copy.issues[issues[name]];

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The server cannot create accounts by email yet, so nothing is sent.
    setUnavailable(submit(event.currentTarget) !== null);
  }

  return (
    <AuthPage account={account} page="register">
      {/* Google keeps one callback per page, so this button makes room for the one in the dialog. */}
      <div className="min-h-11">{!loginOpen && <GoogleButton account={account} page onStart={onGoogle} />}</div>
      <Divider>{labels.divider}</Divider>
      <form noValidate onSubmit={onSubmit} {...form} className="grid gap-[18px]">
        <AuthField name="name" label={copy.name} placeholder={copy.namePlaceholder} autoComplete="name" error={issue('name')} />
        <AuthField name="email" type="email" label={copy.email} placeholder={copy.emailPlaceholder} autoComplete="username" error={issue('email')} />
        <div className="grid items-start gap-x-4 gap-y-[18px] sm:grid-cols-2">
          <AuthField name="password" type="password" label={copy.password} placeholder={labels.passwordPlaceholder} autoComplete="new-password" hint={copy.passwordHint} error={issue('password')} />
          <AuthField name="repeat" type="password" label={copy.repeat} placeholder={copy.repeatPlaceholder} autoComplete="new-password" error={issue('repeat')} />
        </div>
        {unavailable ? <Notice kind="info">{labels.unavailable}</Notice>
          : error && !loginOpen && <Notice kind="error">{cloudCopy[locale].errors[error]}</Notice>}
        <SubmitButton busy={busy}>{labels.submit}</SubmitButton>
      </form>
      <p className="text-sm leading-[21px] text-ink-muted">{labels.ask} <Link to={ROUTE_PATHS.login} state={from} className="rounded font-medium text-[#3E52D9] underline-offset-4 hover:underline">{labels.login}</Link></p>
    </AuthPage>
  );
}
