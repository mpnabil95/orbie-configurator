import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { CloudField } from '../../application/cloudPorts';
import AuthField from '../components/account/AuthField';
import { AuthPage, Notice, SubmitButton } from '../components/account/AuthParts';
import { checkVerify, useFormCheck, verificationParams, type AuthIssue } from '../components/account/authFlow';
import { ROUTE_PATHS } from '../config/routes';
import { accountCopy } from '../i18n/account';
import { cloudCopy } from '../i18n/cloud';
import { useLocale } from '../i18n/localeContext';
import type { AccountHandle } from '../studio/accountContext';

const FIELD_ISSUES: Readonly<Partial<Record<CloudField, AuthIssue>>> = { password: 'passwordRequired' };

export function InvalidLinkNotice() {
  const { locale } = useLocale();
  const labels = accountCopy[locale].verify;
  return <div className="grid justify-items-start gap-4">
    <Notice kind="error">{labels.invalid}</Notice>
    <Link to={ROUTE_PATHS.register}
      className="orbie-btn orbie-btn--blue inline-flex h-[42px] items-center justify-center px-5 text-sm">
      {labels.toRegister}
    </Link>
  </div>;
}

export default function VerifikasiEmail({ account }: { readonly account: AccountHandle }) {
  const { locale } = useLocale();
  const { search } = useLocation();
  const navigate = useNavigate();
  const copy = accountCopy[locale];
  const labels = copy.verify;
  const { state: { busy, error, fields }, controller, cloud } = account;
  const { issues, submit, reject, ...form } = useFormCheck(checkVerify);
  const [serverError, setServerError] = useState<string | null>(null);
  const params = verificationParams(search);
  const serverIssue = fields?.includes('password') ? FIELD_ISSUES.password : issues.password;
  const issue = serverIssue ? copy.issues[serverIssue] : undefined;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);
    if (!params) return;
    const values = submit(event.currentTarget);
    if (!values) return;
    const ok = await controller.signIn(() => cloud.verifyEmail({ ...params, password: values.password }));
    if (ok) {
      navigate(ROUTE_PATHS.account, { replace: true });
      return;
    }
    const current = controller.getSnapshot();
    if (current.error && current.error !== 'link-invalid' && !current.fields?.length) {
      setServerError(current.error === 'login-invalid' ? labels.wrongPassword : cloudCopy[locale].errors[current.error]);
    }
    if (current.fields?.includes('password')) {
      reject({ password: 'passwordRequired' });
    }
  }

  return (
    <AuthPage account={account} page="verify" redirectIfSignedIn={false} waitForSession={false}>
      {!params ? <InvalidLinkNotice /> : (
        <form noValidate onSubmit={(event) => void onSubmit(event)} onBlur={form.onBlur} onChange={form.onChange} className="grid gap-[18px]">
          <AuthField name="password" type="password" label={copy.password} placeholder={labels.passwordPlaceholder}
            autoComplete="current-password" error={issue} />
          {serverError && <Notice kind="error">{serverError}</Notice>}
          {error === 'link-invalid' && <InvalidLinkNotice />}
          <SubmitButton busy={busy}>{labels.submit}</SubmitButton>
        </form>
      )}
    </AuthPage>
  );
}
