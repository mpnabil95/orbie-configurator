import { useEffect, useRef, useState } from 'react';
import { slotTarget } from '../../application/studioPersistenceController';
import type { CatalogProjection } from '../../domain/controlledData';
import type { SemanticDesignState } from '../../domain/semanticState';
import { SLOT_IDS, type DesignId, type SlotTarget } from '../../persistence/designRepository';
import { formatSimulatedIdr, replaceTemplate } from '../format/display';
import type { StudioControllerHandle } from '../studio/useStudioController';
import { Link } from 'react-router-dom';
import OrderSummaryDialog from '../components/order/OrderSummaryDialog';
import FolderCard, { SlotPreview } from '../components/saved/FolderCard';
import MoonOrbitEmblem from '../components/saved/MoonOrbitEmblem';
import {
  ChromeStar,
  LockIcon,
  OpenIcon,
  ShieldIcon,
  SlotFlowIcon,
  TrashIcon,
} from '../components/saved/icons';
import { Sparkle } from '../components/shared/primitives';
import { ROUTE_PATHS } from '../config/routes';
import { useLocale } from '../i18n/localeContext';

const CTA_BASE =
  'inline-flex items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-[13.5px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5263FF] focus-visible:ring-offset-2';

const SLOT_ACTION =
  'inline-flex items-center justify-center gap-1 rounded-lg border border-chrome-silver px-2 py-1.5 text-xs font-medium disabled:opacity-50';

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
  const { copy, locale } = useLocale();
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

  const infoItems = [
    {
      Icon: SlotFlowIcon,
      iconClass: 'bg-[#EEF1FF] text-[#5263FF]',
      title: page.infoAllocationTitle,
      sub: page.infoAllocationSub,
    },
    {
      Icon: ShieldIcon,
      iconClass: 'bg-[#F3EEFF] text-[#8A63FF]',
      title: page.infoGuardTitle,
      sub: page.infoGuardSub,
    },
    {
      Icon: LockIcon,
      iconClass: 'bg-[#EEF1FF] text-[#5263FF]',
      title: page.infoLocalTitle,
      sub: page.infoLocalSub,
    },
  ];

  return (
    <div data-saved-slots="" className="saved-page relative overflow-hidden text-[#25243A]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 top-36 h-[420px] w-[420px] rounded-full"
        style={{
          background: 'radial-gradient(closest-side, rgb(189 169 255 / 0.16), transparent)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-36 top-8 h-[440px] w-[440px] rounded-full"
        style={{
          background: 'radial-gradient(closest-side, rgb(255 158 210 / 0.16), transparent)',
        }}
      />

      <div className="relative mx-auto max-w-[1140px] px-5 pb-12 pt-8 sm:px-6 lg:px-8">
        <header data-aos="up" className="mb-6 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#F1D582] bg-[#FFF3CD] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B541E]">
              <Sparkle className="h-3 w-3" />
              {page.eyebrow}
            </p>
            <h1 className="font-display text-[36px] font-bold leading-[1.1] tracking-[-0.025em] text-[#25243A] sm:text-[42px]">
              {page.titleLead}
              <span className="relative inline-block">
                <span className="bg-gradient-to-r from-[#5263FF] via-[#9C76FF] to-[#FF72B6] bg-clip-text text-transparent">
                  {page.titleAccent}
                </span>
                <Sparkle className="pointer-events-none absolute -right-3 top-0.5 h-3.5 w-3.5 text-[#F79AC8]" />
              </span>
            </h1>
            <p className="mt-2 text-[14px] text-[#5E5D78] sm:text-[15px]">{page.desc}</p>
          </div>

          <div className="w-full shrink-0 rounded-[16px] border border-[#DCE0F0] bg-[#FFFFFF] px-4 py-3.5 shadow-[0_4px_16px_rgba(37,36,58,0.04)] md:w-[300px]">
            <div className="flex items-center justify-between gap-3">
              <p className="whitespace-nowrap">
                <span className="font-display text-[18px] font-bold tabular-nums text-[#25243A]">
                  {count ?? '—'} / 5
                </span>{' '}
                <span className="ml-1 text-[13px] font-medium text-[#6B6B84]">
                  {page.capacityLabel}
                </span>
              </p>
              <span className="whitespace-nowrap rounded-full border border-[#F1D582] bg-[#FFF3CD] px-2.5 py-0.5 text-[11px] font-semibold text-[#755A1D]">
                {page.capacityBadge}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={page.capacityAria}
              aria-valuenow={count}
              aria-valuemin={0}
              aria-valuemax={5}
              className="mt-3 grid grid-cols-5 gap-1.5"
            >
              {SLOT_IDS.map((slot) => (
                <span
                  key={slot}
                  className={`h-[7px] rounded-full border border-[#C6CEE2] ${session.slots?.find(row => row.slotId === slot)?.kind !== 'empty' && session.slots ? 'bg-electric-blue' : 'bg-[#F4F6FC]'}`}
                />
              ))}
            </div>
          </div>
        </header>

        <section data-aos="up" aria-labelledby="saved-hero-title" className="relative mb-6">
          <FolderCard variant="hero" tabWidth="23%">
            <div className="flex flex-col items-center justify-between gap-6 px-6 pb-6 pt-10 md:flex-row md:px-9 md:pb-7 md:pt-[46px]">
              <MoonOrbitEmblem className="h-[108px] w-[108px] shrink-0" />
              <div className="flex-1 text-center md:text-left">
                <h2
                  id="saved-hero-title"
                  className="text-[19px] font-bold leading-snug text-[#25243A] sm:text-[21px]"
                >
                  {page.heroTitle}
                </h2>
                <p className="mt-2 max-w-[560px] text-[13.5px] leading-[1.6] text-[#5C5B75] sm:text-[14px]">
                  {page.heroBody}
                </p>
                <p className="mt-3.5 inline-flex items-center rounded-full border border-[#D4D9EC] bg-[#F5F6FC] px-3 py-1 text-[11.5px] font-semibold text-[#4E4E6A]">
                  {page.heroSpec}
                </p>
              </div>
              <div
                aria-hidden="true"
                className="hidden w-px self-stretch bg-[#E4E6F2] lg:block"
              />
              <div className="flex w-full shrink-0 flex-col gap-2.5 md:w-[216px]">
                <Link
                  to={ROUTE_PATHS.studio}
                  className={`${CTA_BASE} bg-[#FF6EB6] text-[#25243A] shadow-[0_6px_18px_rgba(255,110,182,0.32)] hover:bg-[#F355A4] active:scale-[0.99]`}
                >
                  {page.ctaStudio}
                </Link>
                <Link
                  to={ROUTE_PATHS.catalog}
                  className={`${CTA_BASE} border border-[#C8D0E4] bg-[#FFFFFF] text-[#25243A] hover:border-[#A8B4D4] hover:bg-[#F7F8FE]`}
                >
                  {page.ctaCatalog}
                </Link>
              </div>
            </div>
          </FolderCard>
          <ChromeStar className="right-5 top-3 h-4 w-4" />
          <ChromeStar className="-right-3 top-8 h-6 w-6" />
          <ChromeStar className="-left-3 bottom-4 h-6 w-6" />
          <ChromeStar className="-bottom-1 left-5 h-3.5 w-3.5" />
        </section>

        {session.notice && <p role={session.notice === 'saved' || session.notice === 'deleted' ? 'status' : 'alert'} className="mb-4">
          {labels.notices[session.notice]}
        </p>}
        {session.loadError && <button type="button" disabled={session.busy} className={CTA_BASE}
          onClick={() => void controller.refresh()}>{labels.retry}</button>}
        <ul aria-label={page.slotsAria} className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {SLOT_IDS.map(slotId => {
            const slot = session.slots?.find(row => row.slotId === slotId);
            const status = slot?.kind ?? (session.loadError ? 'unknown' : 'loading');
            const label = `${page.slotLabel} 0${slotId}`;
            const metadata = slot?.kind === 'occupied' ? slot.metadata : null;
            const target = slot && slot.kind !== 'empty' ? slotTarget(slot) : null;
            return (
              <li data-aos="up" key={slotId} data-slot-id={slotId} data-slot-status={status}>
                <FolderCard variant="slot" tabWidth="38%" className="h-full">
                  <div className="flex flex-1 flex-col p-3.5 pt-2.5">
                    <h3 className="mb-2.5 text-xs font-bold">
                      {label}
                    </h3>
                    <SlotPreview thumbnail={metadata?.thumbnail ?? null} label={page.slotPreview} alt={labels.previewAlt}
                      loading={status === 'loading'} />
                    <p className="my-2 text-sm font-medium break-all">{metadata?.displayName ?? labels[status]}</p>
                    {metadata && slot?.kind === 'occupied' && <>
                      <time className="text-xs" dateTime={metadata.lastSavedAt}>{new Intl.DateTimeFormat(
                        locale === 'id' ? 'id-ID' : 'en', { dateStyle: 'medium', timeStyle: 'short' },
                      ).format(new Date(metadata.lastSavedAt))}</time>
                      <p className="mb-2 text-xs">{labels.simulatedPrice} · {formatSimulatedIdr(slot.price)}</p>
                    </>}
                    <div className="mt-auto grid grid-cols-2 gap-2">
                      <button type="button" disabled={locked || slot?.kind !== 'occupied'}
                        data-persistence-trigger aria-label={`${page.slotOpen} ${label}`} className={SLOT_ACTION}
                        onClick={() => { if (target) onOpen(target); }}>
                        <OpenIcon className="h-3 w-3" />{page.slotOpen}
                      </button>
                      <button type="button" disabled={locked || !target}
                        data-persistence-trigger aria-label={`${page.slotDelete} ${label}`} className={SLOT_ACTION}
                        onClick={() => { if (target) controller.askDelete(target); }}>
                        <TrashIcon className="h-3 w-3" />{page.slotDelete}
                      </button>
                      {slot?.kind === 'occupied' && (
                        <button
                          type="button"
                          data-order-trigger=""
                          disabled={locked}
                          aria-label={replaceTemplate(copy.order.slotActionAria, { slot: label })}
                          className={`${SLOT_ACTION} col-span-2`}
                          onClick={(event) => {
                            orderTrigger.current = event.currentTarget;
                            setOrderTarget({
                              slotId: slot.slotId,
                              revisionToken: slot.metadata.revisionToken,
                              design: slot.design,
                              displayName: slot.metadata.displayName,
                              thumbnail: slot.metadata.thumbnail,
                            });
                            setOrderOpen(true);
                          }}
                        >
                          {copy.order.slotAction}
                        </button>
                      )}
                    </div>
                  </div>
                </FolderCard>
              </li>
            );
          })}
        </ul>

        <ul className="mx-auto mb-4 grid max-w-[860px] grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-[auto_auto_auto] lg:whitespace-nowrap">
          {infoItems.map(({ Icon, iconClass, title, sub }) => (
            <li data-aos="up"
              key={title}
              className="flex items-center gap-3 rounded-[14px] border border-[#DDE1F0] bg-[#FFFFFF] px-4 py-3 shadow-[0_3px_12px_rgba(37,36,58,0.03)]"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] ${iconClass}`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12.5px] font-bold leading-tight text-[#25243A]">{title}</p>
                <p className="mt-0.5 text-[11.5px] text-[#6E718B]">{sub}</p>
              </div>
            </li>
          ))}
        </ul>

        <p className="text-center text-[11.5px] text-[#8B8EA8]">{page.disclaimer}</p>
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
    </div>
  );
}
