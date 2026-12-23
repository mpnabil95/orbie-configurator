import type { ControlledIdentities } from '../../../domain/controlledData';
import type { SiteCopy } from '../../i18n/id';
import { replaceTemplate } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { workspaceCopy } from '../../i18n/workspace';
import { OrbieLogomark } from '../../layout/OrbieLogo';

/**
 * Toolbar ruang kerja: judul konfigurator, tag katalog tervalidasi,
 * status jujur WP-6 pending, dan aksi Buka (navigasi) / Simpan (tanpa tulis).
 */
export default function WorkspaceToolbar({
  copy,
  identities,
  onOpen,
  onSave,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: {
  readonly copy: SiteCopy['studio']['toolbar'];
  readonly identities: ControlledIdentities;
  readonly onOpen: () => void;
  readonly onSave: () => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}) {
  const { locale } = useLocale();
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
            data-wp6-persistence-status="pending"
            className="inline-flex items-center gap-2 rounded-pill border border-chrome-silver bg-paper-white px-3 py-2 text-xs font-medium text-deep-ink"
          >
            <span className="h-2 w-2 rounded-full bg-chrome-silver" aria-hidden="true" />
            {copy.wp6Status}
          </span>

          <button
            type="button"
            onClick={onOpen}
            className="whitespace-nowrap rounded-pill border border-chrome-silver bg-paper-white px-4 py-2 text-sm font-medium text-deep-ink transition-colors hover:border-lilac hover:bg-frost-white"
          >
            {copy.openDesign}
          </button>

          <button
            type="button"
            data-zero-write-save=""
            onClick={onSave}
            className="orbie-btn orbie-btn--blue px-4 py-2 text-sm"
          >
            {copy.saveDesign}
          </button>

          <button type="button" disabled={!canUndo} onClick={onUndo} className="rounded-pill border border-chrome-silver px-4 py-2 text-sm disabled:opacity-50">{labels.undo}</button>
          <button type="button" disabled={!canRedo} onClick={onRedo} className="rounded-pill border border-chrome-silver px-4 py-2 text-sm disabled:opacity-50">{labels.redo}</button>
        </div>
      </div>
    </header>
  );
}
