import { useEffect, useRef, useState } from 'react';
import { accountCopy } from '../../i18n/account';
import { cloudCopy } from '../../i18n/cloud';
import { useLocale } from '../../i18n/localeContext';
import type { AccountHandle } from '../../studio/accountContext';

const MAX_WIDTH = 400;

/** Google's own button; one drawn here could not receive a token. `page` is the wide version of the account pages. */
export default function GoogleButton({ account: { cloud, controller }, page = false, onStart }: {
  readonly account: AccountHandle;
  readonly page?: boolean;
  /** Must keep its identity between renders. */
  readonly onStart?: () => void;
}) {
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
      ...(page ? { text: 'continue_with', width: Math.min(MAX_WIDTH, target.current.clientWidth) } : {}),
      onToken: token => {
        onStart?.();
        void controller.signIn(() => cloud.signInWithGoogle(token));
      },
      onError: () => setFailed(true),
    });
  }, [mountGoogleButton, locale, controller, cloud, page, onStart]);

  if (!mountGoogleButton) {
    return page
      ? <button type="button" disabled className="min-h-12 w-full cursor-not-allowed rounded-pill border border-chrome-silver bg-paper-white px-5 py-2 text-[15px] font-semibold text-ink-muted">{labels.googleMissing}</button>
      : <p className="text-sm">{labels.googleMissing}</p>;
  }
  return <>
    <div ref={target} className={page ? 'flex min-h-11 w-full justify-center' : 'min-h-11'} />
    {failed && <p role="alert" className="text-sm">{page ? accountCopy[locale].googleFailed : labels.googleFailed}</p>}
  </>;
}
