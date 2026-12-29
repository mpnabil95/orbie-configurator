import { useEffect, useRef, useState } from 'react';
import { slotTarget } from '../../application/studioPersistenceController';
import type { CatalogProjection } from '../../domain/controlledData';
import type { SemanticDesignState } from '../../domain/semanticState';
import { SLOT_IDS, type DesignId, type SlotTarget } from '../../persistence/designRepository';
import { replaceTemplate } from '../format/display';
import type { StudioControllerHandle } from '../studio/useStudioController';
import { Link } from 'react-router-dom';
import OrderSummaryDialog from '../components/order/OrderSummaryDialog';
import FolderCard, { SlotPreview } from '../components/saved/FolderCard';
import SavedVault, { SavedDesignDetails, vaultActions } from '../components/saved/SavedVault';
import { VaultGridOrnaments, VaultIllustration } from '../components/saved/VaultOrnaments';
import { OpenIcon, TrashIcon } from '../components/saved/icons';
import { ROUTE_PATHS } from '../config/routes';
import { useLocale } from '../i18n/localeContext';
import { useAccountHandle } from '../studio/accountContext';

interface OrderSlotTarget {
  readonly slotId: DesignId;
  readonly revisionToken: string;
  readonly design: SemanticDesignState;
  readonly displayName: string;
  readonly thumbnail: string | null;
}

export default function DesainTersimpan({ studio, catalog, onOpen }: {
  readonly studio: StudioControllerHandle;
  readonly catalog: CatalogProjection;
  readonly onOpen: (target: SlotTarget<DesignId>) => void;
}) {
  const { copy } = useLocale();
  const account = useAccountHandle();
  const labels = copy.persistence;
  const { session, controller } = studio;
  const orderTrigger = useRef<HTMLButtonElement>(null);
  const [orderTarget, setOrderTarget] = useState<OrderSlotTarget | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const count = session.slots?.filter(slot => slot.kind !== 'empty').length;
  const locked = session.busy || !!session.dialog || session.loadError;
  const page = copy.savedPage;

  useEffect(() => {
    if (!orderOpen || !orderTarget || !session.slots) return;
    const current = session.slots.find(slot => slot.slotId === orderTarget.slotId);
    if (current?.kind !== 'occupied' || current.metadata.revisionToken !== orderTarget.revisionToken) {
      setOrderOpen(false);
    }
  }, [session.slots, orderOpen, orderTarget]);

  const accountStatus = account?.state.status;
  return (
    <SavedVault mode="browser" count={count} loadError={session.loadError}
      showAccountHint={accountStatus === 'guest' || accountStatus === 'unreachable'}>
      {session.notice && <p role={session.notice === 'saved' || session.notice === 'deleted' ? 'status' : 'alert'} className="mb-4">
        {labels.notices[session.notice]}
      </p>}
      {session.loadError && <button type="button" disabled={session.busy} className={vaultActions.secondary + ' mb-4'}
        onClick={() => void controller.refresh()}>{labels.retry}</button>}
      <div className="vault-grid">
        <VaultGridOrnaments />
        <ul aria-label={page.slotsAria} className="grid grid-cols-1 gap-4 min-[560px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {SLOT_IDS.map(slotId => {
            const slot = session.slots?.find(row => row.slotId === slotId);
            const status = slot?.kind ?? (session.loadError ? 'unknown' : 'loading');
            const number = String(slotId).padStart(2, '0');
            const label = `${page.slotLabel} ${number}`;
            const target = slot && slot.kind !== 'empty' ? slotTarget(slot) : null;
            return (
              <li data-aos="up" key={slotId} data-slot-id={slotId} data-slot-status={status}>
                <FolderCard variant="slot" tabWidth="38%" className="h-full">
                  <div className="flex flex-1 flex-col p-3.5 pt-2.5">
                    <h3 className="mb-2.5 text-xs font-bold">{label}</h3>
                    {slot?.kind === 'empty' ? (
                      <div className="vault-pocket grid flex-1 content-center justify-items-center gap-2 rounded-xl px-2 py-4 text-center">
                        <span className="vault-plus-aura" aria-hidden="true">
                          <VaultIllustration asset="plus" className="vault-plus" />
                        </span>
                        <p className="text-sm font-medium">{replaceTemplate(page.emptySlot, { slot: number })}</p>
                        {!locked && <Link to={ROUTE_PATHS.studio} className={vaultActions.secondary}
                          data-empty-slot-link="" aria-label={replaceTemplate(page.createDesignAria, { slot: number })}>
                          {page.createDesign}
                        </Link>}
                      </div>
                    ) : (
                      <>
                        {slot?.kind === 'occupied' ? (
                          <SlotPreview thumbnail={slot.metadata.thumbnail}
                            label={page.slotPreview} alt={labels.previewAlt} />
                        ) : status === 'loading' ? (
                          <SlotPreview thumbnail={null} label={page.slotPreview}
                            alt={labels.previewAlt} loading />
                        ) : null}
                        <p className="my-2 text-sm font-medium [overflow-wrap:anywhere]">
                          {slot?.kind === 'occupied' ? slot.metadata.displayName : labels[status]}
                        </p>
                        {slot?.kind === 'occupied' && <SavedDesignDetails slot={slot} />}
                        {target && (
                          <div className="mt-auto grid grid-cols-2 gap-2">
                            {slot?.kind === 'occupied' && (
                              <button type="button" disabled={locked} data-persistence-trigger
                                aria-label={`${page.slotOpen} ${label}`} className={vaultActions.open}
                                onClick={() => onOpen(target)}>
                                <OpenIcon className="h-3 w-3" />{page.slotOpen}
                              </button>
                            )}
                            <button type="button" disabled={locked} data-persistence-trigger
                              aria-label={`${page.slotDelete} ${label}`}
                              className={vaultActions.delete + (slot?.kind === 'occupied' ? '' : ' col-span-2')}
                              onClick={() => controller.askDelete(target)}>
                              <TrashIcon className="h-3 w-3" />{page.slotDelete}
                            </button>
                            {slot?.kind === 'occupied' && (
                              <button type="button" data-order-trigger="" disabled={locked}
                                aria-label={replaceTemplate(copy.order.slotActionAria, { slot: label })}
                                className={vaultActions.order + ' col-span-2'}
                                onClick={event => {
                                  orderTrigger.current = event.currentTarget;
                                  setOrderTarget({
                                    slotId: slot.slotId,
                                    revisionToken: slot.metadata.revisionToken,
                                    design: slot.design,
                                    displayName: slot.metadata.displayName,
                                    thumbnail: slot.metadata.thumbnail,
                                  });
                                  setOrderOpen(true);
                                }}>
                                {copy.order.slotAction}
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </FolderCard>
              </li>
            );
          })}
        </ul>
      </div>

      {orderTarget && (
        <OrderSummaryDialog
          open={orderOpen}
          designState={orderTarget.design}
          catalog={catalog}
          displayName={orderTarget.displayName}
          pngSource={{ kind: 'stored', thumbnail: orderTarget.thumbnail }}
          returnFocusTo={orderTrigger}
          onClose={() => setOrderOpen(false)}
        />
      )}
    </SavedVault>
  );
}
