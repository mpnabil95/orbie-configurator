import { localizeProductName } from '../../format/display';
import { useLayoutEffect, useRef, useState } from 'react';
import { slotTarget, type SaveOptions } from '../../../application/studioPersistenceController';
import { validName, type DesignId, type SlotTarget } from '../../../persistence/designRepository';
import { replaceTemplate } from '../../format/display';
import { cloudCopy } from '../../i18n/cloud';
import { useLocale } from '../../i18n/localeContext';
import type { StudioControllerHandle } from '../../studio/useStudioController';

const button = 'rounded-pill border border-chrome-silver px-4 py-2 text-sm disabled:opacity-50';

export default function PersistenceDialogs({ studio, options, onComplete }: {
  readonly studio: StudioControllerHandle;
  readonly options: SaveOptions;
  readonly onComplete: (result: Promise<boolean>) => Promise<void>;
}) {
  const { session, controller } = studio;
  const { locale, copy: { persistence: copy, studio: { inspector } } } = useLocale();
  const cloud = cloudCopy[locale];
  const { dialog, busy } = session;
  const modal = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const [selection, setSelection] = useState<SlotTarget<DesignId> | null>(null);

  useLayoutEffect(() => {
    const rememberTrigger = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLElement>('[data-persistence-trigger]');
      if (button) trigger.current = button;
    };
    document.addEventListener('click', rememberTrigger, true);
    return () => document.removeEventListener('click', rememberTrigger, true);
  }, []);

  useLayoutEffect(() => {
    const node = modal.current;
    if (dialog && node && !node.open) {
      returnFocus.current ??= trigger.current ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      node.showModal();
      cancel.current?.focus();
    } else if (!dialog && node?.open) {
      node.close();
    }
    if (!dialog && !busy) {
      const previous = returnFocus.current;
      returnFocus.current = null;
      trigger.current = null;
      if (previous?.isConnected && !previous.matches(':disabled')) previous.focus();
      else if (previous) document.getElementById('main')?.focus();
    }
  }, [dialog, busy]);

  const reserved = dialog?.kind === 'overwrite' && dialog.destination?.kind === 'open'
    ? dialog.destination.target.slotId : null;
  const choices = (session.slots ?? []).flatMap(slot => {
    if (slot.kind === 'empty' || slot.slotId === reserved) return [];
    return [{ target: slotTarget(slot), name: slot.kind === 'occupied' ? slot.metadata.displayName : copy[slot.kind] }];
  });
  const current = choices.find(({ target }) =>
    target.slotId === selection?.slotId && target.expectedRevision === selection.expectedRevision);
  const component = dialog?.kind === 'delete-component' ? studio.derived.selectedProduct : null;
  const title = dialog?.kind === 'guard'
    ? dialog.destination.kind === 'reset' ? copy.guardReset
      : dialog.destination.kind === 'leave' ? cloud.guardLeave : copy.guardOpen
    : dialog?.kind === 'conflict' ? cloud.conflictTitle
    : dialog?.kind === 'delete-component' ? inspector.deleteComponent
      : dialog?.kind === 'delete' ? copy.deleteTitle : copy.overwriteTitle;

  function dismiss() {
    setSelection(null);
    controller.cancel();
  }

  return (
    <dialog ref={modal} aria-labelledby="persistence-dialog-title"
      className="m-auto w-[min(92vw,32rem)] rounded-panel border border-chrome-silver bg-paper-white p-6 text-deep-ink backdrop:bg-black/50"
      onCancel={event => { event.preventDefault(); dismiss(); }}>
      {dialog && <>
        <h2 id="persistence-dialog-title" className="mb-4 font-display text-lg font-semibold">{title}</h2>
        {dialog.kind === 'overwrite' && <fieldset className="mb-4 grid gap-2">
          <legend className="mb-2">{copy.overwriteBody}</legend>
          {choices.map(({ target, name }) => <label key={target.slotId} className="flex items-center gap-2">
            <input type="radio" name="overwrite-slot" checked={current?.target.slotId === target.slotId}
              onChange={() => setSelection(target)} />
            {replaceTemplate(copy.slotChoice, { slot: target.slotId, name })}
          </label>)}
        </fieldset>}
        {dialog.kind === 'delete' && <p className="mb-4 break-words">{session.remote
          ? replaceTemplate(cloud.deleteBody, { name: choices.find(({ target }) => target.slotId === dialog.target.slotId)?.name ?? '' })
          : replaceTemplate(copy.deleteBody, { slot: dialog.target.slotId })}</p>}
        {dialog.kind === 'conflict' && <div className="mb-4 grid gap-2" data-conflict="">
          <p>{replaceTemplate(cloud.conflictBody, { time: new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en',
            { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(dialog.lastSavedAt)) })}</p>
          <p className="text-sm">{cloud.conflictLoadHint}</p>
        </div>}
        {dialog.kind === 'delete-component' && <p className="mb-4">{replaceTemplate(
          dialog.descendantCount === 1 ? inspector.deleteSingleDescendant : inspector.deleteDescendants,
          { name: component ? localizeProductName(component, locale) : dialog.instanceId, count: dialog.descendantCount },
        )}</p>}
        {dialog.kind === 'guard' && !validName(session.displayName) && <p role="alert">{copy.nameError}</p>}
        <div className="flex flex-wrap gap-2">
          <button ref={cancel} type="button" className={button} data-dialog-action="secondary" onClick={dismiss}>{copy.cancel}</button>
          {dialog.kind === 'guard' && <>
            <button type="button" className={button} data-dialog-action="danger" onClick={() => void onComplete(controller.guard('discard', options))}>{copy.discard}</button>
            <button type="button" className={button} data-dialog-action="primary" disabled={!validName(session.displayName)}
              onClick={() => void onComplete(controller.guard('save', options))}>{copy.saveFirst}</button>
          </>}
          {dialog.kind === 'conflict' && <>
            <button type="button" className={button} data-dialog-action="danger" onClick={() => void onComplete(controller.resolveConflict('load', options))}>{cloud.conflictLoad}</button>
            <button type="button" className={button} data-dialog-action="primary" onClick={() => void controller.resolveConflict('save-new', options)}>{cloud.conflictNew}</button>
          </>}
          {dialog.kind === 'delete' && <button type="button" className={button} data-dialog-action="danger"
            onClick={() => void controller.confirmDelete()}>{copy.confirmDelete}</button>}
          {dialog.kind === 'delete-component' && <button type="button" className={button} data-dialog-action="danger"
            onClick={() => controller.confirmComponentDelete()}>{inspector.deleteComponent}</button>}
          {dialog.kind === 'overwrite' && <button type="button" className={button} data-dialog-action="danger" disabled={!current}
            onClick={() => {
              if (!current) return;
              setSelection(null);
              void onComplete(controller.overwrite(current.target, options));
            }}>{copy.confirmOverwrite}</button>}
        </div>
      </>}
    </dialog>
  );
}
