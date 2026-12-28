import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { SlotSummary } from '../../../application/studioPersistenceController';
import { SLOT_IDS } from '../../../persistence/designRepository';
import { ROUTE_PATHS } from '../../config/routes';
import { formatSimulatedIdr } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import FolderCard from './FolderCard';
import { VaultIllustration } from './VaultOrnaments';
import { LockIcon, ReceiptIcon, ShieldIcon, SlotFlowIcon } from './icons';

const action = 'vault-action inline-flex min-w-0 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-center text-xs font-medium disabled:opacity-50';
export const vaultActions = {
  secondary: action + ' vault-action--secondary',
  open: action + ' vault-action--open',
  delete: action + ' vault-action--delete',
  order: action + ' vault-action--order',
};

type VaultProps = { readonly children: ReactNode } & (
  | { readonly mode: 'cloud' }
  | {
    readonly mode: 'browser';
    readonly count: number | undefined;
    readonly loadError: boolean;
    readonly showAccountHint: boolean;
  }
);

export default function SavedVault(props: VaultProps) {
  const { copy } = useLocale();
  const page = copy.savedPage;
  const local = props.mode === 'browser';
  const details = page[props.mode];
  const benefits = [
    { Icon: local ? SlotFlowIcon : LockIcon, text: details.benefit },
    { Icon: ShieldIcon, text: page.saveBenefit },
    { Icon: ReceiptIcon, text: page.orderBenefit },
  ];

  return (
    <div className="saved-page text-deep-ink"
      data-saved-slots={local ? '' : undefined} data-cloud-designs={local ? undefined : ''}>
      <div className="vault-container mx-auto pb-12 pt-8">
        <header data-aos="up" className="vault-header mb-6 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="vault-mode mb-3 inline-flex rounded-full border px-3 py-1 text-xs font-semibold">
              {details.mode}
            </p>
            <h1 className="font-display text-[36px] font-bold leading-[1.1] tracking-[-0.025em] sm:text-[42px]">
              {page.titleLead}{' '}
              <span className="vault-title-accent">{page.titleAccent}</span>
              <span className="vault-title-sparkle" aria-hidden="true" />
            </h1>
          </div>
          {local && <Capacity count={props.count} loadError={props.loadError} />}
        </header>

        <section data-aos="up" aria-labelledby="saved-hero-title" className="mb-6">
          <FolderCard variant="hero" tabWidth="23%">
            <div className="vault-banner flex flex-col items-center gap-5 px-5 pb-6 pt-8 md:flex-row md:gap-4 md:px-6 lg:gap-5">
              <div className="vault-lock-aura" aria-hidden="true">
                <VaultIllustration asset="lock" className="vault-lock" />
              </div>
              <div className="min-w-0 flex-1 text-center md:text-left">
                <h2 id="saved-hero-title" className="text-xl font-bold">{details.title}</h2>
                <p className="mt-2 text-sm text-pretty text-[#44485E]">{details.body}</p>
                {local && props.showAccountHint && (
                  <p className="mt-2 text-sm text-[#44485E]">{page.accountHint}</p>
                )}
              </div>
              <div className="flex w-full shrink-0 flex-col gap-2 md:w-48 lg:w-52">
                <Link to={ROUTE_PATHS.studio} className={vaultActions.secondary + ' vault-action--studio px-4 text-sm'}>
                  {page.ctaStudio}
                </Link>
                <Link to={ROUTE_PATHS.catalog} className={vaultActions.secondary}>
                  {page.ctaCatalog}
                </Link>
              </div>
            </div>
          </FolderCard>
        </section>

        {props.children}

        <ul className="vault-benefits mb-4 mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
          {benefits.map(({ Icon, text }) => (
            <li key={text} className="vault-glass vault-benefit flex items-center gap-2.5 rounded-card px-3 py-3 text-[13.5px]/5 font-medium">
              <span aria-hidden="true" className="vault-benefit-icon grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#4553E6]">
                <Icon className="h-4 w-4" />
              </span>
              {text}
            </li>
          ))}
        </ul>
        <p className="text-center text-xs text-[#44485E]">{page.disclaimer}</p>
      </div>
    </div>
  );
}

function Capacity({ count, loadError }: {
  readonly count: number | undefined;
  readonly loadError: boolean;
}) {
  const { copy } = useLocale();
  const page = copy.savedPage;
  const label = loadError && count !== undefined ? page.capacityLastKnown : page.capacityLabel;
  const unknown = loadError && count === undefined;

  return (
    <div data-vault-capacity="" className="vault-glass w-full rounded-card px-4 py-3 md:w-[300px] md:shrink-0">
      <p className="text-sm font-medium">
        <span className="mr-2 text-lg font-bold tabular-nums">{count ?? '—'} / {SLOT_IDS.length}</span>
        {label}
      </p>
      <div role={unknown ? undefined : count === undefined ? 'progressbar' : 'meter'}
        aria-label={unknown ? undefined : label}
        aria-valuemin={unknown ? undefined : 0}
        aria-valuemax={unknown ? undefined : SLOT_IDS.length}
        aria-valuenow={count}
        className="mt-2 grid grid-cols-5 gap-1.5">
        {SLOT_IDS.map((id, index) => (
          <span key={id} aria-hidden="true" data-capacity-segment={index < (count ?? 0) ? 'filled' : 'empty'}
            className="vault-capacity-segment" />
        ))}
      </div>
    </div>
  );
}

export function SavedDesignDetails({ slot }: {
  readonly slot: Extract<SlotSummary, { kind: 'occupied' }>;
}) {
  const { copy, locale } = useLocale();
  const { lastSavedAt } = slot.metadata;
  return (
    <>
      <time className="text-xs text-[#44485E]" dateTime={lastSavedAt}>{new Intl.DateTimeFormat(
        locale === 'id' ? 'id-ID' : 'en', { dateStyle: 'medium', timeStyle: 'short' },
      ).format(new Date(lastSavedAt))}</time>
      <p className="mb-2 text-xs text-[#44485E]">
        <span className="font-semibold text-[#44485E]">{copy.savedPage.estimate} ·</span>{' '}
        <strong className="font-bold text-[#25243A] tabular-nums">{formatSimulatedIdr(slot.price)}</strong>
      </p>
    </>
  );
}
