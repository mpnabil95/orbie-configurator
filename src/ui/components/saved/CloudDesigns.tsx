import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CloudResult } from '../../../application/cloudPorts';
import { slotTarget, type SlotSummary } from '../../../application/studioPersistenceController';
import type { CatalogProjection } from '../../../domain/controlledData';
import type { DesignId, SlotTarget } from '../../../persistence/designRepository';
import { ROUTE_PATHS, shareLink } from '../../config/routes';
import { formatSimulatedIdr, replaceTemplate } from '../../format/display';
import { cloudCopy } from '../../i18n/cloud';
import { useLocale } from '../../i18n/localeContext';
import type { AccountHandle } from '../../studio/accountContext';
import { copyText } from '../../studio/copyText';
import type { StudioControllerHandle } from '../../studio/useStudioController';
import OrderSummaryDialog from '../order/OrderSummaryDialog';
import FolderCard, { SlotPreview } from './FolderCard';
import RakitCharm from '../shared/RakitCharm';

const ACTION = 'inline-flex items-center justify-center rounded-lg border border-chrome-silver px-2 py-1.5 text-xs font-medium disabled:opacity-50';
type Occupied = Extract<SlotSummary, { kind: 'occupied' }>;

/** Saved designs of the signed-in account. Guests see the five browser slots instead. */
export default function CloudDesigns({ studio, account, catalog, onOpen }: {
  readonly studio: StudioControllerHandle;
  readonly account: AccountHandle;
  readonly catalog: CatalogProjection;
  readonly onOpen: (target: SlotTarget<DesignId>) => void;
}) {
  const { locale, copy } = useLocale();
  const labels = cloudCopy[locale];
  const { session, controller } = studio;
  const { cloud, migration } = account;
  const refreshLocal = useRef(migration.refresh);
  useEffect(() => refreshLocal.current(), []);
  const [sharing, setSharing] = useState<DesignId | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const orderTrigger = useRef<HTMLButtonElement>(null);
  const [order, setOrder] = useState<Occupied | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const locked = session.busy || !!session.dialog || session.loadError || sharing !== null;

  async function copyLink(shareCode: string) {
    const url = shareLink(shareCode);
    // Clipboard access can be refused, so the address itself is the fallback.
    setMessage({ error: false, text: await copyText(url) ? labels.linkCopied : replaceTemplate(labels.linkReady, { url }) });
  }

  async function changeSharing<T>(id: DesignId, request: Promise<CloudResult<T>>, done: (value: T) => Promise<void> | void) {
    setSharing(id);
    setMessage(null);
    const result = await request;
    if (result.ok) await done(result.value);
    else setMessage({ error: true, text: labels.errors[result.code] });
    await controller.refresh();
    setSharing(null);
  }

  return (
    <div data-cloud-designs="" className="mx-auto max-w-[1140px] px-5 pb-12 pt-8 text-deep-ink sm:px-6 lg:px-8">
      <header data-aos="up" className="mb-6">
        <p className="mb-3 inline-flex rounded-full border border-lilac bg-frost-white px-3 py-1 text-[11px] font-bold uppercase tracking-[0.06em]">{labels.pageEyebrow}</p>
        <h1 className="font-display text-[36px] font-bold leading-[1.1] tracking-[-0.025em] sm:text-[42px]">{labels.pageTitle}</h1>
        <p className="mt-2 text-[15px] text-deep-ink/75">{labels.pageBody}</p>
      </header>

      {migration.state.count > 0 && <aside data-local-designs="" className="mb-6 flex flex-wrap items-center gap-3 rounded-card border border-lilac bg-paper-white px-4 py-3 text-sm">
        <p className="flex-1 basis-48">{replaceTemplate(labels.localTitle, { count: migration.state.count })}</p>
        <button type="button" className={`${ACTION} px-4 py-2`} disabled={locked} onClick={migration.offer}>{labels.localOpen}</button>
      </aside>}
      {session.notice && <p role={session.notice === 'saved' || session.notice === 'deleted' ? 'status' : 'alert'} className="mb-4">
        {copy.persistence.notices[session.notice]}</p>}
      {message && <p role={message.error ? 'alert' : 'status'} className="mb-4 break-all">{message.text}</p>}
      {session.loadError && <button type="button" disabled={session.busy} className={`${ACTION} mb-4 px-4 py-2`}
        onClick={() => void controller.refresh()}>{labels.retry}</button>}
      {!session.slots && !session.loadError && <div className="rakit-tunda grid justify-items-center gap-3 text-center">
        <RakitCharm className="h-28 w-28" />
        <p role="status">{labels.loading}</p>
      </div>}
      {session.slots?.length === 0 && <div className="grid justify-items-start gap-4">
        <p>{labels.empty}</p>
        <Link to={ROUTE_PATHS.studio} className="orbie-btn orbie-btn--pink px-5 py-2.5 text-sm">{labels.toStudio}</Link>
      </div>}

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {session.slots?.map(slot => {
          if (slot.kind === 'empty') return null;
          const target = slotTarget(slot);
          const metadata = slot.kind === 'occupied' ? slot.metadata : null;
          const name = metadata?.displayName ?? copy.persistence[slot.kind];
          const shareCode = metadata?.shareCode;
          return (
            <li data-aos="up" key={slot.slotId} data-cloud-design={slot.kind}>
              <FolderCard variant="slot" tabWidth="38%" className="h-full">
                <div className="flex flex-1 flex-col p-3.5 pt-4">
                  <SlotPreview thumbnail={metadata?.thumbnail ?? null} label={copy.savedPage.slotPreview} alt={copy.persistence.previewAlt} />
                  <h2 className="my-2 text-sm font-semibold [overflow-wrap:anywhere]">{name}</h2>
                  {slot.kind === 'occupied' && <>
                    <time className="text-xs" dateTime={slot.metadata.lastSavedAt}>{new Intl.DateTimeFormat(
                      locale === 'id' ? 'id-ID' : 'en', { dateStyle: 'medium', timeStyle: 'short' },
                    ).format(new Date(slot.metadata.lastSavedAt))}</time>
                    <p className="mb-2 text-xs">{copy.persistence.simulatedPrice} · {formatSimulatedIdr(slot.price)}</p>
                  </>}
                  <div className="mt-auto grid grid-cols-2 gap-2">
                    <button type="button" className={ACTION} disabled={locked || slot.kind !== 'occupied'} data-persistence-trigger
                      aria-label={replaceTemplate(labels.openAria, { name })} onClick={() => onOpen(target)}>{labels.open}</button>
                    <button type="button" className={ACTION} disabled={locked || !target.expectedRevision} data-persistence-trigger
                      aria-label={replaceTemplate(labels.deleteAria, { name })} onClick={() => controller.askDelete(target)}>{labels.delete}</button>
                    {slot.kind === 'occupied' && <>
                      <button type="button" className={`${ACTION} col-span-2`} disabled={locked} data-order-trigger=""
                        aria-label={replaceTemplate(labels.orderAria, { name })}
                        onClick={event => { orderTrigger.current = event.currentTarget; setOrder(slot); setOrderOpen(true); }}>{copy.order.slotAction}</button>
                      {shareCode ? <>
                        <button type="button" className={ACTION} onClick={() => void copyLink(shareCode)}>{labels.copyLink}</button>
                        <button type="button" className={ACTION} disabled={locked}
                          onClick={() => void changeSharing(slot.slotId, cloud.unshare(String(slot.slotId)),
                            () => setMessage({ error: false, text: labels.unshared }))}>{labels.unshare}</button>
                        <p className="col-span-2 text-[11px] text-deep-ink/70">{labels.shareOn}</p>
                      </> : <button type="button" className={`${ACTION} col-span-2`} disabled={locked}
                        aria-label={replaceTemplate(labels.shareAria, { name })}
                        onClick={() => void changeSharing(slot.slotId, cloud.share(String(slot.slotId)), copyLink)}>{labels.share}</button>}
                    </>}
                  </div>
                </div>
              </FolderCard>
            </li>
          );
        })}
      </ul>

      {order && <OrderSummaryDialog open={orderOpen} designState={order.design} catalog={catalog} displayName={order.metadata.displayName}
        pngSource={{ kind: 'remote', thumbnail: order.metadata.thumbnail, load: cloud.loadImage }}
        returnFocusTo={orderTrigger} onClose={() => setOrderOpen(false)} />}
    </div>
  );
}
