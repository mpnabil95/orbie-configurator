import { matchPath, useLocation } from 'react-router-dom';
import { ROUTE_PATHS } from '../../config/routes';
import { replaceTemplate } from '../../format/display';
import { cloudCopy } from '../../i18n/cloud';
import { useLocale } from '../../i18n/localeContext';
import type { AccountHandle } from '../../studio/accountContext';

const button = 'rounded-pill border border-chrome-silver bg-paper-white px-3 py-1.5 text-xs font-semibold';

/** Account problems that need a decision, wherever the user is. */
export default function AccountBanner({ account }: { readonly account: AccountHandle }) {
  const { locale } = useLocale();
  const labels = cloudCopy[locale];
  const { state: { status, user, switched, error, loginOpen }, controller } = account;
  const { pathname } = useLocation();
  if (loginOpen) return null;
  // The account page shows these two states itself.
  if ((status === 'expired' || status === 'unreachable') && matchPath(ROUTE_PATHS.account, pathname)) return null;
  const banner = status === 'expired' ? {
    text: labels.expired,
    actions: [[labels.signInAgain, controller.openLogin], [labels.asGuest, controller.continueAsGuest]] as const,
  } : status === 'unreachable' ? {
    text: labels.unreachable, actions: [[labels.retry, () => void controller.resume()]] as const,
  } : error && status === 'signed-in' ? {
    text: labels.signOutFailed, actions: [[labels.close, controller.dismiss]] as const,
  } : switched ? {
    text: replaceTemplate(labels.switched, { name: user?.name ?? '' }), actions: [[labels.close, controller.dismiss]] as const,
  } : null;
  if (!banner) return null;
  return (
    <div data-account-banner={status} role="alert" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4">
      <div className="pointer-events-auto flex max-w-xl flex-wrap items-center gap-3 rounded-card border border-lilac bg-frost-white px-4 py-3 text-sm font-medium text-deep-ink shadow-[0_10px_28px_rgba(37,36,58,0.12)]">
        <p className="min-w-0 flex-1 basis-60">{banner.text}</p>
        {banner.actions.map(([label, action]) => <button key={label} type="button" className={button} onClick={action}>{label}</button>)}
      </div>
    </div>
  );
}
