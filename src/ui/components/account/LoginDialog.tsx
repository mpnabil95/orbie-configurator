import { useEffect, useRef, useState, type FormEvent } from 'react';
import { cloudCopy } from '../../i18n/cloud';
import { useLocale } from '../../i18n/localeContext';
import type { AccountHandle } from '../../studio/accountContext';
import Modal from '../shared/Modal';

const button = 'rounded-pill border border-chrome-silver px-4 py-2 text-sm disabled:opacity-50';
const field = 'rounded-card border border-chrome-silver px-3 py-2 text-sm';

export default function LoginDialog({ account }: { readonly account: AccountHandle }) {
  const { locale } = useLocale();
  const labels = cloudCopy[locale];
  const { state, controller } = account;
  return (
    <Modal open={state.loginOpen} titleId="login-title" onDismiss={controller.closeLogin}>
      <h2 id="login-title" className="mb-2 font-display text-lg font-semibold">{labels.loginTitle}</h2>
      <p className="mb-4 text-sm">{labels.loginBody}</p>
      <GoogleButton account={account} />
      {import.meta.env.DEV && account.cloud.signInWithPassword && <DevLogin account={account} />}
      {state.error && <p role="alert" className="mt-3 text-sm font-medium">{labels.errors[state.error]}</p>}
      <button type="button" className={`${button} mt-4`} disabled={state.busy} onClick={controller.closeLogin}>{labels.cancel}</button>
    </Modal>
  );
}

function GoogleButton({ account: { cloud, controller } }: { readonly account: AccountHandle }) {
  const { locale } = useLocale();
  const labels = cloudCopy[locale];
  const target = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const { mountGoogleButton } = cloud;

  useEffect(() => {
    if (!target.current || !mountGoogleButton) return;
    setFailed(false);
    return mountGoogleButton(target.current, {
      locale,
      onToken: token => void controller.signIn(() => cloud.signInWithGoogle(token)),
      onError: () => setFailed(true),
    });
  }, [mountGoogleButton, locale, controller, cloud]);

  if (!mountGoogleButton) return <p className="text-sm">{labels.googleMissing}</p>;
  return <>
    <div ref={target} className="min-h-11" />
    {failed && <p role="alert" className="text-sm">{labels.googleFailed}</p>}
  </>;
}

/** Development builds only; the endpoint does not exist in production either. */
function DevLogin({ account: { cloud, controller, state } }: { readonly account: AccountHandle }) {
  const { locale } = useLocale();
  const labels = cloudCopy[locale];
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void controller.signIn(() => cloud.signInWithPassword!(String(data.get('email')), String(data.get('password'))));
  }
  return (
    <form data-dev-login="" onSubmit={submit} className="mt-4 grid gap-2 border-t border-chrome-silver pt-4">
      <label className="grid gap-1 text-xs">{labels.email}<input className={field} name="email" type="email" required autoComplete="username" /></label>
      <label className="grid gap-1 text-xs">{labels.password}<input className={field} name="password" type="password" required autoComplete="current-password" /></label>
      <button type="submit" className={button} disabled={state.busy}>{labels.devLogin}</button>
    </form>
  );
}
