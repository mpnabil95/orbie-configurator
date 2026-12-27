import type { PersistenceNotice } from '../../../application/studioPersistenceController';
import type { StudioNotice as StudioNoticeState } from '../../../application/studioController';
import { useLocale } from '../../i18n/localeContext';
import { workspaceCopy } from '../../i18n/workspace';
import { catalogCopy } from '../../i18n/catalog';
import { replaceTemplate } from '../../format/display';
import type { SiteCopy } from '../../i18n/id';

/**
 * Notifikasi mengambang di tengah-bawah layar.
 * Penolakan perintah memakai Status Error; informasi/lainnya memakai status netral.
 */
export default function StudioNotice({
  notice,
  persistenceNotice,
  copy,
  onDismiss,
}: {
  readonly persistenceNotice: PersistenceNotice | null;
  readonly notice: StudioNoticeState | null;
  readonly copy: SiteCopy['studio']['notice'];
  readonly onDismiss: () => void;
}) {
  const { locale, copy: { persistence, studio } } = useLocale();
  if (!notice && !persistenceNotice) {
    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        <div role="status" aria-live="polite" className="sr-only" />
      </div>
    );
  }

  let title: string | null = null;
  let body: string;
  let isError = false;

  if (persistenceNotice) {
    body = persistence.notices[persistenceNotice];
    isError = persistenceNotice !== 'saved' && persistenceNotice !== 'deleted';
  } else if (!notice) {
    return null;
  } else switch (notice.category) {
    case 'bridge-reset':
      body = workspaceCopy[locale].bridgeReset;
      break;
    case 'resin-sibling-bridge':
      body = studio.preview.resinSiblingBridge;
      break;
    case 'archived-choice':
      body = catalogCopy[locale].archivedChoice;
      break;
    case 'command-failure':
      body = replaceTemplate(copy.commandFailure, { message: notice.message });
      isError = true;
      break;
    case 'fixture-compatibility':
      title = copy.fixtureTitle;
      body = `${notice.evaluation.label} — ${notice.evaluation.message}`;
      break;
    case 'demonstrator-scope':
      title = copy.scopeTitle;
      body = `${notice.evaluation.label} — ${notice.evaluation.message}`;
      break;
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      <div
        data-notice-category={persistenceNotice ?? notice?.category}
        role={isError ? 'alert' : 'status'}
        aria-live={isError ? 'assertive' : 'polite'}
        className={`pointer-events-auto flex max-w-xl items-start gap-3 rounded-card border px-4 py-3 text-sm font-medium ${
          isError
            ? 'border-status-error-text/25 bg-status-error text-status-error-text'
            : 'border-chrome-silver bg-status-success text-deep-ink'
        }`}
      >
        <span className="mt-0.5 shrink-0" aria-hidden="true">
          {isError ? (
            <svg viewBox="0 0 16 16" className="h-4 w-4" focusable="false">
              <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path d="M8 4.6v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="8" cy="11" r="0.9" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" className="h-4 w-4" focusable="false">
              <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path d="M8 7.2v3.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="8" cy="4.9" r="0.9" fill="currentColor" />
            </svg>
          )}
        </span>
        <div className="min-w-0 flex-1">
          {title && <p className="font-semibold leading-snug">{title}</p>}
          <p className="leading-snug">{body}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={copy.dismiss}
          className="-mr-1 -mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-base leading-none opacity-70 transition-opacity hover:opacity-100"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </div>
  );
}
