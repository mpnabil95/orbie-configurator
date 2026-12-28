import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { CloudField } from '../../application/cloudPorts';
import { replaceTemplate } from '../format/display';
import AuthField from '../components/account/AuthField';
import { AuthPage, Divider, Notice, SubmitButton } from '../components/account/AuthParts';
import { checkRegister, returnPath, useFormCheck, type AuthIssue } from '../components/account/authFlow';
import GoogleButton from '../components/account/GoogleButton';
import { ROUTE_PATHS } from '../config/routes';
import { accountCopy } from '../i18n/account';
import { cloudCopy } from '../i18n/cloud';
import { useLocale } from '../i18n/localeContext';
import type { Locale } from '../i18n';
import type { AccountHandle } from '../studio/accountContext';

const link = 'rounded font-medium text-[#3E52D9] underline-offset-4 hover:underline';
const serverField = (field: CloudField) => field === 'passwordConfirmation' ? 'repeat' : field;
const FIELD_ISSUES: Readonly<Partial<Record<CloudField, AuthIssue>>> = {
  name: 'nameInvalid', email: 'emailTaken', password: 'passwordShort', passwordConfirmation: 'passwordMismatch',
};

export function CheckEmail({ locale, email, secondsLeft, resending, sent, error, onResend }: {
  readonly locale: Locale;
  readonly email: string;
  readonly secondsLeft: number;
  readonly resending: boolean;
  readonly sent: boolean;
  readonly error: string | null;
  readonly onResend: () => void;
}) {
  const labels = accountCopy[locale].register.checkEmail;
  const waiting = secondsLeft > 0;
  return <div className="grid gap-[18px]">
    <div>
      <h2 className="font-display text-xl font-bold leading-6 text-deep-ink">{labels.title}</h2>
      <p className="mt-2 text-sm leading-5 text-ink-muted">{replaceTemplate(labels.body, { email })}</p>
      <p className="mt-1.5 text-sm leading-5 text-ink-muted">{labels.expires}</p>
    </div>
    <button type="button" disabled={waiting || resending} onClick={onResend}
      className="orbie-btn orbie-btn--blue h-12 w-full text-sm disabled:cursor-not-allowed disabled:opacity-50">
      {waiting ? replaceTemplate(labels.resendIn, { seconds: secondsLeft }) : labels.resend}
    </button>
    {sent && <Notice kind="info">{labels.sent}</Notice>}
    {error && <Notice kind="error">{cloudCopy[locale].errors[error as keyof typeof cloudCopy.id.errors]}</Notice>}
    <Link to={ROUTE_PATHS.login} className={`${link} justify-self-center text-sm`}>{labels.backToLogin}</Link>
  </div>;
}

export default function Daftar({ account }: { readonly account: AccountHandle }) {
  const { locale } = useLocale();
  const { state: from } = useLocation();
  const navigate = useNavigate();
  const copy = accountCopy[locale];
  const labels = copy.register;
  const { state: { busy: accountBusy, loginOpen, error: accountError }, controller, cloud } = account;
  const { issues, submit, reject, ...form } = useFormCheck(checkRegister);
  const [submitting, setSubmitting] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const timer = useRef<number | null>(null);
  const onGoogle = useCallback(() => { setGeneralError(null); }, []);
  const busy = submitting || accountBusy;
  const secondsLeft = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
  const issue = (name: string) => issues[name] && copy.issues[issues[name]];

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return undefined;
    const tick = () => setNow(Date.now());
    tick();
    timer.current = window.setInterval(tick, 250);
    return () => { if (timer.current !== null) window.clearInterval(timer.current); };
  }, [cooldownUntil]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGeneralError(null);
    const values = submit(event.currentTarget);
    if (!values) return;
    const email = values.email.trim();
    setSubmitting(true);
    // Verification switched off signs the new account straight in, like a normal login.
    const signedIn = await controller.register({
      name: values.name.trim(), email, password: values.password, passwordConfirmation: values.repeat,
    });
    setSubmitting(false);
    if (signedIn) {
      navigate(returnPath(from), { replace: true });
      return;
    }
    const current = controller.getSnapshot();
    if (current.user) return;
    if (current.fields?.length) {
      reject(Object.fromEntries(current.fields.map(field => [serverField(field), FIELD_ISSUES[field] ?? 'emailInvalid'])));
      return;
    }
    if (current.error) {
      setGeneralError(current.error);
      return;
    }
    setRegisteredEmail(email);
  }

  async function onResend() {
    if (!registeredEmail || resending || secondsLeft > 0) return;
    setResendError(null);
    setResent(false);
    setCooldownUntil(Date.now() + 60_000);
    setNow(Date.now());
    setResending(true);
    const result = await cloud.resendVerification(registeredEmail);
    setResending(false);
    if (result.ok) setResent(true);
    else setResendError(result.code);
  }

  if (registeredEmail) {
    return (
      <AuthPage account={account} page="register">
        <CheckEmail locale={locale} email={registeredEmail} secondsLeft={secondsLeft} resending={resending}
          sent={resent} error={resendError} onResend={() => void onResend()} />
      </AuthPage>
    );
  }

  return (
    <AuthPage account={account} page="register">
      {/* Google keeps one callback per page, so this button makes room for the one in the dialog. */}
      <div className={`min-h-11 ${busy ? 'pointer-events-none opacity-50' : ''}`} aria-disabled={busy || undefined}>
        {!loginOpen && <GoogleButton account={account} page onStart={onGoogle} />}
      </div>
      <Divider>{labels.divider}</Divider>
      <form noValidate onSubmit={(event) => void onSubmit(event)} onBlur={form.onBlur} onChange={form.onChange} className="grid gap-[18px]">
        <AuthField name="name" label={copy.name} placeholder={copy.namePlaceholder} autoComplete="name" error={issue('name')} />
        <AuthField name="email" type="email" label={copy.email} placeholder={copy.emailPlaceholder} autoComplete="username" error={issue('email')} />
        <div className="grid items-start gap-x-4 gap-y-[18px] sm:grid-cols-2">
          <AuthField name="password" type="password" label={copy.password} placeholder={labels.passwordPlaceholder} autoComplete="new-password" hint={copy.passwordHint} error={issue('password')} />
          <AuthField name="repeat" type="password" label={copy.repeat} placeholder={copy.repeatPlaceholder} autoComplete="new-password" error={issue('repeat')} />
        </div>
        {generalError && !loginOpen && <Notice kind="error">{cloudCopy[locale].errors[generalError as keyof typeof cloudCopy.id.errors]}</Notice>}
        {!generalError && accountError && !loginOpen && <Notice kind="error">{cloudCopy[locale].errors[accountError]}</Notice>}
        <SubmitButton busy={busy}>{labels.submit}</SubmitButton>
      </form>
      <p className="text-sm leading-[21px] text-ink-muted">{labels.ask} <Link to={ROUTE_PATHS.login} state={from} className={link}>{labels.login}</Link></p>
    </AuthPage>
  );
}
