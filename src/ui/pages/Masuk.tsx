import { useCallback, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthField from '../components/account/AuthField';
import { AuthPage, Divider, Notice, SubmitButton } from '../components/account/AuthParts';
import { checkLogin, useFormCheck } from '../components/account/authFlow';
import GoogleButton from '../components/account/GoogleButton';
import { ROUTE_PATHS } from '../config/routes';
import { accountCopy } from '../i18n/account';
import { cloudCopy } from '../i18n/cloud';
import { useLocale } from '../i18n/localeContext';
import type { AccountHandle } from '../studio/accountContext';

const link = 'rounded font-medium text-[#3E52D9] underline-offset-4 hover:underline';

export default function Masuk({ account }: { readonly account: AccountHandle }) {
  const { locale } = useLocale();
  const { state: from } = useLocation();
  const copy = accountCopy[locale];
  const labels = copy.login;
  const { state: { busy, error, loginOpen }, controller, cloud } = account;
  const { issues, submit, ...form } = useFormCheck(checkLogin);
  const [unavailable, setUnavailable] = useState(false);
  const [byEmail, setByEmail] = useState(false);
  const onGoogle = useCallback(() => { setByEmail(false); setUnavailable(false); }, []);
  const issue = (name: string) => issues[name] && copy.issues[issues[name]];

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUnavailable(false);
    const values = submit(event.currentTarget);
    if (!values) return;
    const { signInWithPassword } = cloud;
    if (!signInWithPassword) { setUnavailable(true); return; }
    setByEmail(true);
    void controller.signIn(() => signInWithPassword(values.email.trim(), values.password));
  }

  return (
    <AuthPage account={account} page="login">
      {/* Google keeps one callback per page, so this button makes room for the one in the dialog. */}
      <div className="min-h-11">{!loginOpen && <GoogleButton account={account} page onStart={onGoogle} />}</div>
      <Divider>{labels.divider}</Divider>
      <form noValidate onSubmit={onSubmit} {...form} className="grid gap-[18px]">
        <AuthField name="email" type="email" label={copy.email} placeholder={copy.emailPlaceholder} autoComplete="username" error={issue('email')} />
        <div>
          <AuthField name="password" type="password" label={copy.password} placeholder={labels.passwordPlaceholder} autoComplete="current-password" error={issue('password')} />
          <p className="mt-2.5 text-xs leading-[18px] text-ink-muted">{labels.forgot}</p>
        </div>
        {unavailable ? <Notice kind="info">{labels.unavailable}</Notice>
          : error && !loginOpen && <Notice kind="error">{byEmail && error === 'login-invalid' ? labels.wrong : cloudCopy[locale].errors[error]}</Notice>}
        <SubmitButton busy={busy}>{labels.submit}</SubmitButton>
      </form>
      <div className="grid gap-1.5 text-ink-muted">
        <p className="text-sm leading-[21px]">{labels.ask} <Link to={ROUTE_PATHS.register} state={from} className={link}>{labels.register}</Link></p>
        <p className="text-xs leading-[18px]">{labels.guest} <Link to={ROUTE_PATHS.studio} className={link}>{labels.asGuest}</Link></p>
      </div>
    </AuthPage>
  );
}
