import { replaceTemplate } from '../../format/display';
import { cloudCopy } from '../../i18n/cloud';
import { useLocale } from '../../i18n/localeContext';
import type { AccountHandle } from '../../studio/accountContext';
import Modal from '../shared/Modal';

const button = 'rounded-pill border border-chrome-silver px-4 py-2 text-sm disabled:opacity-50';

export default function MigrationDialog({ account: { migration } }: { readonly account: AccountHandle }) {
  const { locale } = useLocale();
  const labels = cloudCopy[locale];
  const { state, start, close } = migration;
  const { phase, rows, error, count, skipped } = state;
  const running = phase === 'running';
  const retry = phase === 'done' && rows.some(row => row.result !== 'moved' && row.result !== 'rejected');
  return (
    <Modal open={phase !== 'closed'} titleId="migration-title" onDismiss={close}>
      <h2 id="migration-title" className="mb-3 font-display text-lg font-semibold">{phase === 'done' ? labels.migrateDone : labels.migrateTitle}</h2>
      {phase === 'done' ? <>
        {error && <p role="alert" className="mb-3 text-sm font-medium">{labels.errors[error]}</p>}
        <ul role="status" className="mb-4 grid gap-2 text-sm">
          {rows.map(row => <li key={row.slotId} data-migration-result={row.result} className="rounded-card border border-chrome-silver/70 bg-frost-white px-3 py-2">
            <strong className="[overflow-wrap:anywhere]">{row.name}</strong><br />{labels.results[row.result]}
          </li>)}
        </ul>
      </> : <>
        <p className="mb-2">{replaceTemplate(labels.migrateBody, { count })}</p>
        <p className="mb-2 text-sm text-deep-ink/75">{labels.migrateSafe}</p>
      </>}
      {skipped > 0 && <p className="mb-2 text-sm">{replaceTemplate(labels.migrateSkipped, { count: skipped })}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {phase !== 'done' && <button type="button" className="orbie-btn border border-electric-blue bg-electric-blue px-4 py-2 text-sm text-white hover:bg-electric-blue-deep disabled:opacity-50" data-dialog-action="primary" disabled={running}
          onClick={start}>{running ? labels.migrating : labels.migrate}</button>}
        {retry && <button type="button" className={button} data-dialog-action="secondary" onClick={start}>{labels.retry}</button>}
        <button type="button" className={button} data-dialog-action="secondary" disabled={running} onClick={close}>{phase === 'done' ? labels.close : labels.keepLocal}</button>
      </div>
    </Modal>
  );
}
