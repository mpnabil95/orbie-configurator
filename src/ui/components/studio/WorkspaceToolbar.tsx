import { validName } from '../../../persistence/designRepository';
import type { StudioControllerHandle } from '../../studio/useStudioController';
import type { ControlledIdentities } from '../../../domain/controlledData';
import type { SiteCopy } from '../../i18n/id';
import { replaceTemplate } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { cloudCopy } from '../../i18n/cloud';
import { workspaceCopy } from '../../i18n/workspace';
import { OrbieLogomark } from '../../layout/OrbieLogo';

export default function WorkspaceToolbar({
  copy,
  identities,
  onOpen,
  onSave,
  session,
  onName,
  onReset,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: {
  readonly copy: SiteCopy['studio']['toolbar'];
  readonly identities: ControlledIdentities;
  readonly onOpen: () => void;
  readonly onSave: (mode: 'update' | 'new') => void;
  readonly session: StudioControllerHandle['session'];
  readonly onName: (name: string) => void;
  readonly onReset: () => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}) {
  const { locale, copy: { persistence } } = useLocale();
  const nameValid = validName(session.displayName);
  const locked = session.busy || !!session.dialog;
  const labels = workspaceCopy[locale];
  const catalogTag = replaceTemplate(copy.catalogTag, {
    catalogId: identities.catalogId,
    catalogVersion: identities.catalogVersion,
  });

  return (
    <header className="border-b border-chrome-silver/70 bg-paper-white">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 md:min-h-14 md:px-8">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <OrbieLogomark className="h-7 w-7 shrink-0" />
          <h1 className="font-display text-lg font-bold leading-tight text-deep-ink sm:text-xl">
            {copy.title}
          </h1>
          <span
            data-catalog-identity=""
            className="inline-flex items-center gap-2 rounded-pill border border-lilac bg-frost-white px-3 py-1 text-xs font-medium text-deep-ink"
          >
            <span
              className="h-2 w-2 rounded-full bg-status-success ring-1 ring-chrome-silver"
              aria-hidden="true"
            />
            {catalogTag}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-persistence-status={session.isDirty ? 'dirty' : session.linkedSlotId ? 'linked' : 'unsaved'}
            className="inline-flex items-center gap-2 rounded-pill border border-chrome-silver bg-paper-white px-3 py-2 text-xs font-medium text-deep-ink"
          >
            <span className="h-2 w-2 rounded-full bg-chrome-silver" aria-hidden="true" />
            {session.linkedSlotId
              ? session.remote ? cloudCopy[locale].linked : replaceTemplate(persistence.linked, { slot: session.linkedSlotId })
              : persistence.unsaved}
            {session.isDirty && ' · ' + persistence.dirty}
          </span>

          <button
            type="button"
            onClick={onOpen}
            className="whitespace-nowrap rounded-pill border border-chrome-silver bg-paper-white px-4 py-2 text-sm font-medium text-deep-ink transition-colors hover:border-lilac hover:bg-frost-white"
          >
            {copy.openDesign}
          </button>

          <label className="grid gap-1 text-xs">
            {persistence.name}
            <input className="rounded-card border border-chrome-silver px-2 py-1" value={session.displayName}
              onChange={event => onName(event.target.value)} readOnly={locked}
              aria-invalid={!nameValid} aria-describedby={!nameValid ? 'design-name-error' : undefined} />
            {!nameValid && <span id="design-name-error" role="alert">{persistence.nameError}</span>}
          </label>
          <button type="button" disabled={locked || !nameValid || !session.linkedSlotId || !session.isDirty}
            onClick={() => onSave('update')} className="orbie-btn orbie-btn--blue px-4 py-2 text-sm disabled:opacity-50">
            {persistence.saveChanges}
          </button>
          <button type="button" disabled={locked || !nameValid} data-persistence-trigger onClick={() => onSave('new')}
            className="rounded-pill border border-chrome-silver px-4 py-2 text-sm disabled:opacity-50">
            {persistence.saveNew}
          </button>
          <button type="button" disabled={locked} data-persistence-trigger onClick={onReset}
            className="rounded-pill border border-chrome-silver px-4 py-2 text-sm disabled:opacity-50">
            {persistence.resetStarter}
          </button>
          <button type="button" disabled={locked || !canUndo} aria-keyshortcuts="Control+Z Meta+Z" onClick={onUndo} className="rounded-pill border border-chrome-silver px-4 py-2 text-sm disabled:opacity-50">{labels.undo}</button>
          <button type="button" disabled={locked || !canRedo} onClick={onRedo} className="rounded-pill border border-chrome-silver px-4 py-2 text-sm disabled:opacity-50">{labels.redo}</button>
        </div>
      </div>
    </header>
  );
}
