import { Link } from 'react-router-dom';
import { ROUTE_PATHS } from '../../config/routes';
import { accountCopy } from '../../i18n/account';
import { cloudCopy } from '../../i18n/cloud';
import { useLocale } from '../../i18n/localeContext';
import { useAccountHandle } from '../../studio/accountContext';

const button = 'inline-flex h-8 items-center whitespace-nowrap rounded-pill border border-chrome-silver bg-paper-white px-3 text-sm font-semibold text-deep-ink transition-colors hover:bg-frost-white disabled:opacity-50 sm:px-4';

/** Renders nothing when no cloud is configured. */
export default function AccountMenu() {
  const account = useAccountHandle();
  const { locale } = useLocale();
  if (!account) return null;
  const labels = cloudCopy[locale];
  const { state: { status }, controller } = account;
  if (status === 'checking') return <button type="button" data-account={status} className={button} disabled>{labels.checking}</button>;
  // Signing in again over the current page keeps the Studio draft in view.
  if (status === 'expired') return <button type="button" data-account={status} className={button} onClick={controller.openLogin}>{labels.signInAgain}</button>;
  return status === 'signed-in'
    ? <Link data-account={status} className={button} to={ROUTE_PATHS.account}>{accountCopy[locale].menu}</Link>
    : <Link data-account={status} className={button} to={ROUTE_PATHS.login}>{labels.signIn}</Link>;
}
