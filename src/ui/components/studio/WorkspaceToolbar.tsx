import { useState } from 'react';
import { validName } from '../../../persistence/designRepository';
import type { StudioControllerHandle } from '../../studio/useStudioController';
import { useLocale } from '../../i18n/localeContext';
import { studioWorkspace } from '../../i18n/studioWorkspace';
import { PencilIcon } from './StudioIcons';

const button = 'studio-button';
const menu = 'grid gap-1 rounded-card border border-chrome-silver bg-paper-white p-2';

export default function WorkspaceToolbar({ onOpen, onSave, session, onName, onReset, onShare, shareStatus }: {
  readonly onOpen: () => void;
  readonly onSave: (mode: 'update' | 'new') => void;
  readonly session: StudioControllerHandle['session'];
  readonly onName: (name: string) => void;
  readonly onReset: () => void;
  readonly onShare?: () => void;
  readonly shareStatus: string;
}) {
  const { locale, copy } = useLocale();
  const labels = studioWorkspace[locale];
  const locked = session.busy || !!session.dialog;
  const bound = session.linkedSlotId !== null;
  const [draft, setDraft] = useState<string | null>(null);
  const nameValid = validName(draft ?? session.displayName);
  function finish() {
    if (draft !== null && validName(draft)) {
      onName(draft);
      setDraft(null);
    }
  }

  return <header className="studio-workspace-bar relative z-20 flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-chrome-silver bg-paper-white px-4 py-2">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <h1 className="sr-only">{copy.studio.toolbar.title}</h1>
      <label>
        <span className="sr-only">{copy.persistence.name}</span>
        <span aria-hidden="true" className="studio-design-name-icon"><PencilIcon /></span>
        <input className="studio-button studio-design-name w-56 min-w-0 font-semibold"
          placeholder={labels.draft} value={draft ?? session.displayName} readOnly={locked} aria-invalid={!nameValid}
          aria-describedby={!nameValid ? 'design-name-error' : undefined}
          onChange={event => setDraft(event.target.value)} onBlur={finish}
          onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); finish(); }
            if (event.key === 'Escape') { event.preventDefault(); setDraft(null); }
          }} />
      </label>
      {!nameValid && <span role="alert" id="design-name-error" className="text-xs">{copy.persistence.nameError}</span>}
      <span data-persistence-status={session.isDirty ? 'dirty' : bound ? 'linked' : 'unsaved'} className="studio-save-status" role="status">
        {!bound ? copy.persistence.unsaved : session.isDirty ? copy.persistence.dirty : labels.saved}
      </span>
      {shareStatus && <span role="status" className="max-w-60 break-all text-xs">{shareStatus}</span>}
    </div>
    <div className="flex flex-wrap items-center gap-1">
      <button type="button" className={button} disabled={locked} onClick={onOpen}>{copy.studio.toolbar.openDesign}</button>
      <button type="button" className={button + ' studio-reset'} data-persistence-trigger disabled={locked}
        onClick={onReset}>{labels.reset}</button>
      <button type="button" className={button + ' studio-primary'} data-persistence-trigger
        disabled={locked || !nameValid || (bound && !session.isDirty && draft === null)}
        onClick={() => { finish(); onSave(bound ? 'update' : 'new'); }}>{labels.save}</button>
      {bound && <details className="studio-disclosure">
        <summary className={button + ' cursor-pointer list-none'} aria-label={labels.saveOptions}>▾</summary>
        <div className={menu}><button type="button" className={button} data-persistence-trigger disabled={locked || !nameValid}
          onClick={() => {
            finish();
            onSave('new');
          }}>{labels.saveNew}</button></div>
      </details>}
      {onShare && <details className="studio-disclosure">
        <summary className={button + ' cursor-pointer list-none'} aria-label={labels.more}>⋯</summary>
        <div className={menu}>
          <button type="button" className={button} disabled={locked} onClick={onShare}>{labels.share}</button>
        </div>
      </details>}
    </div>
  </header>;
}
