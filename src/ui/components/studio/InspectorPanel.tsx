import { type CSSProperties } from 'react';
import { isArchived, isColorArchived, offeredColors, offeredDesignId } from '../../../application/catalogAvailability';
import { LICHERA_PRODUCT_PREFIX, type CatalogProjection } from '../../../domain/controlledData';
import type { SemanticInstance } from '../../../domain/semanticState';
import { useAvailability } from '../../catalog/catalogContext';
import { formatSimulatedIdr, localizeColorLabel, localizeProductName } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { studioWorkspace } from '../../i18n/studioWorkspace';
import { workspaceCopy } from '../../i18n/workspace';
import { motifSwatch } from '../beranda/motifSwatches';
import { TrashIcon } from './StudioIcons';
import { StudioPanelHeaderMarks } from './StudioOrnaments';

export interface InspectorPanelProps {
  readonly selectedInstance: SemanticInstance | null;
  readonly catalog: CatalogProjection;
  readonly onColorChange: (colorId: string) => void;
  readonly onSwapCharm: (choice: { readonly productId: string; readonly colorId: string }) => void;
  readonly canRemove: boolean;
  readonly onRemove: () => void;
  readonly onSwapBase?: () => void;
  readonly onAttachHere?: () => void;
  readonly onParent?: () => void;
  readonly locked?: boolean;
}

const button = 'studio-button';

export default function InspectorPanel({
  selectedInstance, catalog, onColorChange, onSwapCharm, canRemove, onRemove,
  onSwapBase, onAttachHere, onParent, locked = false,
}: InspectorPanelProps) {
  const { locale, copy } = useLocale();
  const labels = studioWorkspace[locale];
  const inspector = copy.studio.inspector;
  const availability = useAvailability();
  const product = selectedInstance && catalog.productById[selectedInstance.productId];
  const isRoot = selectedInstance?.id === 'instance-base';
  const letters = catalog.selectableCards.filter(item => item.series);
  const otherCharms = product?.role === 'charm' ? catalog.selectableCards.filter(item =>
    item.role === 'charm' && item.id !== product.id && (!product.series || !item.series) &&
    !isArchived(availability, item.id) && offeredDesignId(item, availability, selectedInstance?.colorId)) : [];

  return <section aria-labelledby="studio-inspector-title" className="studio-inspector min-w-0 px-3 py-2">
    <h2 id="studio-inspector-title" className="studio-panel-title"><StudioPanelHeaderMarks index="02" />{inspector.title}</h2>
    {!selectedInstance || !product ? <p className="text-sm">{inspector.noSelection}</p> : <>
      <div className="my-1 flex items-start justify-between gap-2 text-sm font-semibold">
        <h3 className="min-w-0 truncate" title={localizeProductName(product, locale)}>{localizeProductName(product, locale)}</h3>
        <span className="shrink-0 tabular-nums">{formatSimulatedIdr(product.unitPriceIdr)}</span>
      </div>
      {product.series ? <div className="grid gap-1 text-xs">
        <label className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-1">{labels.letter}
          <select className={button} value={product.id} disabled={locked} onChange={event => {
            const target = catalog.productById[event.target.value];
            const colorId = offeredDesignId(target, availability, selectedInstance.colorId);
            if (colorId) onSwapCharm({ productId: target.id, colorId });
          }}>
            {letters.map(letter => {
              const token = letter.id.slice(LICHERA_PRODUCT_PREFIX.length).toUpperCase();
              const next = offeredDesignId(letter, availability, selectedInstance.colorId);
              const fallback = next && next !== selectedInstance.colorId && letter.allowedColors.find(color => color.colorId === next);
              return <option key={letter.id} value={letter.id} data-swap-letter={token}
                disabled={letter.id !== product.id && (isArchived(availability, letter.id) || !next)}>
                {token}{fallback ? ' · ' + localizeColorLabel(fallback, locale) : ''}
              </option>;
            })}
          </select>
        </label>
        <label className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-1">{labels.motif}
          <select className={button} value={selectedInstance.colorId} disabled={locked || isArchived(availability, product.id)}
            onChange={event => onSwapCharm({ productId: product.id, colorId: event.target.value })}>
            {product.allowedColors.map(color => <option key={color.colorId} value={color.colorId} data-color-id={color.colorId}
              disabled={isColorArchived(availability, product.id, color.colorId)}>{localizeColorLabel(color, locale)}</option>)}
          </select>
        </label>
        <div role="group" aria-label={labels.motif} className="studio-motif-strip flex flex-wrap gap-1">
          {product.allowedColors.map(color => <button key={color.colorId} type="button"
            className="studio-motif-swatch" data-motif-swatch={color.colorId}
            aria-pressed={selectedInstance.colorId === color.colorId}
            aria-label={localizeColorLabel(color, locale)}
            disabled={locked || isArchived(availability, product.id) || isColorArchived(availability, product.id, color.colorId)}
            onClick={() => onSwapCharm({ productId: product.id, colorId: color.colorId })}>
            <span aria-hidden="true" className="studio-motif-dot size-[18px] shrink-0 rounded-full border border-chrome-silver"
              style={{ backgroundColor: color.hex, backgroundImage: motifSwatch(color.colorId) }} />
          </button>)}
        </div>
      </div> : <div role="group" aria-label={inspector.colorGroup} className="flex flex-wrap gap-1">
        {offeredColors(product, availability, selectedInstance.colorId).map(color => <button key={color.colorId}
          type="button" className={button} data-color-id={color.colorId}
          aria-pressed={selectedInstance.colorId === color.colorId}
          disabled={locked || isColorArchived(availability, product.id, color.colorId)}
          onClick={() => onColorChange(color.colorId)}>
          <span aria-hidden="true" className="studio-finish-dot size-3.5 shrink-0 rounded-full border border-chrome-silver"
            data-finish={color.metalness >= 0.5 ? 'metal' : 'enamel'}
            style={{ '--finish-color': color.hex } as CSSProperties} />
          {localizeColorLabel(color, locale)}
        </button>)}
      </div>}
      {otherCharms.length > 0 && <details className="studio-disclosure mt-1 text-xs">
        <summary className="studio-info-trigger py-1">{labels.otherCharms}</summary>
        <div className="grid gap-2 rounded-card border border-chrome-silver bg-paper-white p-2">
          <select aria-label={labels.otherCharms} className={button} defaultValue="" disabled={locked}
            onChange={event => {
              const target = catalog.productById[event.target.value];
              const colorId = target && offeredDesignId(target, availability, selectedInstance.colorId);
              if (colorId) onSwapCharm({ productId: target.id, colorId });
              event.currentTarget.value = '';
              event.currentTarget.closest('details')?.querySelector('summary')?.focus();
            }}>
            <option value="" disabled>{labels.otherCharms}</option>
            {otherCharms.map(item => <option key={item.id} value={item.id} data-swap-product={item.id}>{localizeProductName(item, locale)}</option>)}
          </select>
        </div>
      </details>}
      <div className="mt-2 flex flex-wrap gap-1">
        {isRoot ? <button type="button" className={button} disabled={locked} onClick={onSwapBase}>{workspaceCopy[locale].swapBase} →</button> : <>
          {onAttachHere && <button type="button" className={button} disabled={locked} onClick={onAttachHere}>{labels.here}</button>}
          {onParent && <button type="button" className={button} disabled={locked} onClick={onParent}>{labels.parent}</button>}
          <button type="button" data-persistence-trigger className="studio-button studio-danger" disabled={!canRemove} onClick={onRemove}>
            <TrashIcon />{inspector.deleteComponent}
          </button>
        </>}
      </div>
    </>}
  </section>;
}
