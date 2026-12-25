import { replaceTemplate } from '../../format/display';
import { cloudCopy } from '../../i18n/cloud';
import { useLocale } from '../../i18n/localeContext';
import { useAccountHandle } from '../../studio/accountContext';

const button = 'whitespace-nowrap rounded-pill border border-chrome-silver bg-paper-white px-3 py-1.5 text-xs font-semibold text-deep-ink transition-colors hover:bg-frost-white disabled:opacity-50';

/** Renders nothing when no cloud is configured. */
export default function AccountMenu() {
  const account = useAccountHandle();
  const { locale } = useLocale();
  if (!account) return null;
  const labels = cloudCopy[locale];
  const { state: { status, user, busy }, controller, signOut } = account;
  if (status === 'signed-in' && user) {
    return (
      <div data-account="signed-in" className="flex items-center gap-2">
        <span className="hidden max-w-28 truncate text-xs font-medium min-[1440px]:inline" title={user.email}
          aria-label={replaceTemplate(labels.signedInAs, { name: user.name })}>{user.name}</span>
        <button type="button" className={button} disabled={busy} title={user.email} onClick={signOut}>{labels.signOut}</button>
      </div>
    );
  }
  return (
    <button type="button" data-account={status} className={button} disabled={status === 'checking'} onClick={controller.openLogin}>
      {status === 'checking' ? labels.checking : status === 'expired' ? labels.signInAgain : labels.signIn}
    </button>
  );
}
