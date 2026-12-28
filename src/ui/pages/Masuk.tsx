import { useCallback, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { CloudField } from '../../application/cloudPorts';
import AuthField from '../components/account/AuthField';
import { AuthPage, Divider, Notice, SubmitButton } from '../components/account/AuthParts';
import { checkLogin, useFormCheck, type AuthIssue } from '../components/account/authFlow';
import GoogleButton from '../components/account/GoogleButton';
import { ROUTE_PATHS } from '../config/routes';
import { accountCopy } from '../i18n/account';
import { cloudCopy } from '../i18n/cloud';
import { useLocale } from '../i18n/localeContext';
import type { AccountHandle } from '../studio/accountContext';
import type { Locale } from '../i18n';

const link = 'rounded font-medium text-[#3E52D9] underline-offset-4 hover:underline';
const FIELD_ISSUES: Readonly<Partial<Record<CloudField, AuthIssue>>> = {
  email: 'emailInvalid', password: 'passwordRequired',
};

export function LoginNotice({ locale, byEmail, error, fields, resending, resent, onResend }: {
  readonly locale: Locale;
  readonly byEmail: boolean;
  readonly error: string | null;
  readonly fields?: readonly CloudField[];
  readonly resending: boolean;
  readonly resent: boolean;
  readonly onResend: () => void;
}): ReactNode {
  const labels = accountCopy[locale].login;
  if (error === 'email-not-verified') {
    return <div className="grid gap-2.5">
      <Notice kind="error">{labels.unverified}</Notice>
      <button type="button" disabled={resending} onClick={onResend}
        className="orbie-btn orbie-btn--blue h-[42px] w-full text-sm disabled:cursor-not-allowed disabled:opacity-50">
        {labels.resend}
      </button>
      {resent && <Notice kind="info">{labels.resendSent}</Notice>}
    </div>;
  }
  if (fields?.length) return null;
  return error ? <Notice kind="error">{byEmail && error === 'login-invalid' ? labels.wrong : cloudCopy[locale].errors[error as keyof typeof cloudCopy.id.errors]}</Notice> : null;
}

export default function Masuk({ account }: { readonly account: AccountHandle }) {
  const { locale } = useLocale();
  const { state: from } = useLocation();
  const copy = accountCopy[locale];
  const labels = copy.login;
  const { state: { busy, error, fields, loginOpen }, controller, cloud } = account;
  const { issues, submit, ...form } = useFormCheck(checkLogin);
  const [byEmail, setByEmail] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const onGoogle = useCallback(() => { setByEmail(false); setResent(false); }, []);
  const serverIssue = (name: string) => fields?.includes(name as CloudField) ? FIELD_ISSUES[name as CloudField] : undefined;
  const issue = (name: string) => {
    const found = issues[name] ?? serverIssue(name);
    return found ? copy.issues[found] : undefined;
  };

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResent(false);
    const values = submit(event.currentTarget);
    if (!values) return;
    setByEmail(true);
    void controller.signIn(() => cloud.signInWithEmail(values.email.trim(), values.password));
  }

  async function onResend() {
    const email = (emailRef.current?.value ?? '').trim();
    if (!email || resending) return;
    setResending(true);
    const result = await cloud.resendVerification(email);
    setResending(false);
    setResent(result.ok);
  }

  return (
    <AuthPage account={account} page="login">
      {/* Google keeps one callback per page, so this button makes room for the one in the dialog. */}
      <div className={`min-h-11 ${busy ? 'pointer-events-none opacity-50' : ''}`} aria-disabled={busy || undefined}>
        {!loginOpen && <GoogleButton account={account} page onStart={onGoogle} />}
      </div>
      <Divider>{labels.divider}</Divider>
      <form noValidate onSubmit={onSubmit} onBlur={form.onBlur} onChange={form.onChange} className="grid gap-[18px]">
        <div ref={(node) => {
          const input = node?.querySelector<HTMLInputElement>('input[name="email"]');
          emailRef.current = input ?? emailRef.current;
        }}>
          <AuthField name="email" type="email" label={copy.email} placeholder={copy.emailPlaceholder} autoComplete="username" error={issue('email')} />
        </div>
        <div>
          <AuthField name="password" type="password" label={copy.password} placeholder={labels.passwordPlaceholder} autoComplete="current-password" error={issue('password')} />
          <p className="mt-2.5 grid gap-1 text-xs leading-[18px] text-ink-muted">
            <span>{labels.forgot}</span>
            <span>{labels.googleHint}</span>
          </p>
        </div>
        {!loginOpen && <LoginNotice locale={locale} byEmail={byEmail} error={error} fields={fields}
          resending={resending} resent={resent} onResend={() => void onResend()} />}
        <SubmitButton busy={busy}>{labels.submit}</SubmitButton>
      </form>
      <div className="grid gap-1.5 text-ink-muted">
        <p className="text-sm leading-[21px]">{labels.ask} <Link to={ROUTE_PATHS.register} state={from} className={link}>{labels.register}</Link></p>
        <p className="text-xs leading-[18px]">{labels.guest} <Link to={ROUTE_PATHS.studio} className={link}>{labels.asGuest}</Link></p>
      </div>
    </AuthPage>
  );
}
