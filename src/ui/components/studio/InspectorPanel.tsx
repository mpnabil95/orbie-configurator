import { offeredColors } from '../../../application/catalogAvailability';
import { useAvailability } from '../../catalog/catalogContext';
import type { CatalogProjection } from '../../../domain/controlledData';
import type { FixtureCompatibilityEvaluation } from '../../../domain/d08Compatibility';
import type { SemanticInstance } from '../../../domain/semanticState';
import {
  formatSimulatedIdr,
  localizeColorLabel,
  localizeProductName,
} from '../../format/display';
import { workspaceCopy } from '../../i18n/workspace';
import { useLocale } from '../../i18n/localeContext';

export interface InspectorPanelProps {
  readonly selectedInstance: SemanticInstance | null;
  readonly catalog: CatalogProjection;
  readonly fixtureCompatibility: FixtureCompatibilityEvaluation;
  readonly onColorChange: (colorId: string) => void;
  readonly canRemove: boolean;
  readonly onRemove: () => void;
  readonly onCheckCompatibility: () => void;
  readonly onUnsupportedScope: () => void;
}

/**
 * Inspector for the selected semantic instance.
 * All roles — including the structural connector — expose their allowed colors.
 * The root displays the MVP-D07 protection note.
 */
export default function InspectorPanel({
  selectedInstance,
  catalog,
  fixtureCompatibility,
  onColorChange,
  canRemove,
  onRemove,
  onCheckCompatibility,
  onUnsupportedScope,
}: InspectorPanelProps) {
  const { locale, copy } = useLocale();
  const inspectorCopy = copy.studio.inspector;
  const availability = useAvailability();
  const product = selectedInstance
    ? catalog.productById[selectedInstance.productId]
    : undefined;

  const secondaryAction =
    'rounded-pill border border-chrome-silver bg-paper-white px-4 py-2 text-sm font-medium text-deep-ink transition-colors hover:border-lilac hover:bg-frost-white';

  return (
    <section
      aria-labelledby="studio-inspector-title"
      className="flex shrink-0 flex-col rounded-panel border border-chrome-silver bg-paper-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="studio-inspector-title"
          className="font-display text-base font-semibold text-deep-ink"
        >
          {inspectorCopy.title}
        </h2>
        <span className="inline-flex items-center gap-2 rounded-pill border border-lilac bg-frost-white px-3 py-1 text-xs font-medium text-deep-ink">
          <span className="h-2 w-2 rounded-full bg-bubblegum-pink" aria-hidden="true" />
          {inspectorCopy.badge}
        </span>
      </div>

      {!selectedInstance || !product ? (
        <p className="mt-4 rounded-card border border-dashed border-chrome-silver bg-frost-white px-4 py-6 text-sm text-ink-muted">
          {inspectorCopy.noSelection}
        </p>
      ) : (
        <div className="mt-3 rounded-card border border-chrome-silver/70 bg-frost-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <span className="rounded-pill border border-lilac bg-paper-white px-3 py-0.5 font-display text-[11px] font-semibold uppercase tracking-wide text-deep-ink">
                  {copy.studio.roles[product.role]}
                </span>
                <span className="rounded-pill border border-chrome-silver bg-paper-white px-3 py-0.5 text-[11px] font-medium text-deep-ink/75">
                  {product.material}
                </span>
              </span>
              <h3 className="mt-2 break-words font-display text-lg font-bold leading-snug text-deep-ink">
                {localizeProductName(product, locale)}
              </h3>
              <p className="mt-0.5 break-words text-[11px] leading-snug text-deep-ink/70">
                {selectedInstance.id}
              </p>
            </span>
            <span className="shrink-0 font-display text-sm font-semibold tabular-nums text-deep-ink">
              {formatSimulatedIdr(product.unitPriceIdr)}
            </span>
          </div>

          <div
            role="group"
            aria-label={inspectorCopy.colorGroup}
            className="mt-4 flex flex-wrap gap-2"
          >
            {offeredColors(product, availability, selectedInstance.colorId).map((color) => {
              const active = color.colorId === selectedInstance.colorId;
              return (
                <button
                  key={color.colorId}
                  type="button"
                  data-color-id={color.colorId}
                  aria-pressed={active}
                  onClick={() => onColorChange(color.colorId)}
                  className={
                    active
                      ? 'inline-flex items-center gap-2 rounded-pill border border-electric-blue bg-paper-white px-3 py-1 text-xs font-semibold text-deep-ink'
                      : 'inline-flex items-center gap-2 rounded-pill border border-chrome-silver/70 bg-paper-white px-3 py-1 text-xs font-medium text-deep-ink/75 transition-colors hover:border-lilac hover:text-deep-ink'
                  }
                >
                  <span
                    className="h-3 w-3 rounded-full border border-chrome-silver"
                    style={{ backgroundColor: color.hex }}
                    aria-hidden="true"
                  />
                  {localizeColorLabel(color, locale)}
                </button>
              );
            })}
          </div>

          {product.variantPaths && <p className="mt-3 text-xs">{workspaceCopy[locale].resin}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" disabled={!canRemove} data-persistence-trigger aria-describedby={selectedInstance.id === 'instance-base' ? 'studio-root-protection' : undefined} onClick={onRemove} className={secondaryAction}>
              {inspectorCopy.deleteComponent}
            </button>
            {selectedInstance.id === 'instance-base' && <p id="studio-root-protection" data-structural-protection="MVP-D07" className="text-xs">
              {inspectorCopy.protectedNote}
            </p>}
          </div>

          <div className="mt-3 rounded-card border border-chrome-silver/70 bg-paper-white px-3 py-2 text-xs leading-relaxed text-deep-ink/80">
            <p className="font-semibold text-deep-ink">
              {inspectorCopy.compatibilityLabel}
            </p>
            <p data-fixture-outcome={fixtureCompatibility.outcome} className="mt-0.5">
              {fixtureCompatibility.label} — {fixtureCompatibility.message}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={onCheckCompatibility} className={secondaryAction}>
              {inspectorCopy.checkCompatibility}
            </button>
            <button type="button" onClick={onUnsupportedScope} className={secondaryAction}>
              {inspectorCopy.unsupportedAction}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
