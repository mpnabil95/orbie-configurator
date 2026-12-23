import { useState, type RefObject } from 'react';
import type { StudioDerivedView, StudioPort, StudioState } from '../../../application/studioController';
import type { CatalogProjection } from '../../../domain/controlledData';
import { previewBackgrounds, SceneAdapter, type SceneAdapterHandle } from '../../../scene/SceneAdapter';
import { localizeProductName } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { workspaceCopy } from '../../i18n/workspace';

const control = 'rounded-pill border border-chrome-silver bg-paper-white px-3 py-1.5 text-sm aria-pressed:border-electric-blue aria-pressed:bg-soft-pink';

export default function PreviewPanel({ scene, catalog, state, derived, onSelectInstance, onSelectPort }: {
  readonly scene: RefObject<SceneAdapterHandle | null>;
  readonly catalog: CatalogProjection;
  readonly state: StudioState;
  readonly derived: StudioDerivedView;
  readonly onSelectInstance: (instanceId: string) => void;
  readonly onSelectPort: (port: StudioPort | null) => void;
}) {
  const { locale, copy } = useLocale();
  const labels = workspaceCopy[locale];
  const [mode, setMode] = useState<'orbit' | 'pan'>('orbit');
  const [background, setBackground] = useState<keyof typeof previewBackgrounds>('Dark');
  const [allDots, setAllDots] = useState(false);
  const [capture, setCapture] = useState<string | null | undefined>();
  const { selectedInstanceId, port } = state;
  const { instances } = state.history.present;
  const optionIndex = derived.ports.findIndex(option => option.instanceId === port?.instanceId && option.anchorId === port.anchorId);
  const visible = derived.ports.filter(option => allDots || option.instanceId === selectedInstanceId);
  const backgroundLabels = { Dark: labels.dark, Neutral: labels.neutral, Light: labels.light };

  return (
    <section aria-labelledby="studio-preview-title" className="flex min-w-0 flex-col gap-3 rounded-panel border border-chrome-silver bg-paper-white p-4 xl:min-h-0 xl:overflow-y-auto">
      <h2 id="studio-preview-title" className="font-display text-base font-semibold">{copy.studio.preview.title}</h2>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={control} aria-pressed={mode === 'orbit'} onClick={() => setMode('orbit')}>{labels.orbit}</button>
        <button type="button" className={control} aria-pressed={mode === 'pan'} onClick={() => setMode('pan')}>{labels.pan}</button>
        <button type="button" className={control} onClick={() => scene.current?.resetView()}>{labels.reset}</button>
        <label className="text-sm">{labels.background}{' '}
          <select className={control} value={background} onChange={event => setBackground(event.target.value as keyof typeof previewBackgrounds)}>
            {(Object.keys(previewBackgrounds) as (keyof typeof previewBackgrounds)[]).map(key =>
              <option key={key} value={key}>{backgroundLabels[key]}</option>)}
          </select>
        </label>
      </div>
      <div data-scene-viewport="" className="relative h-[460px] min-h-[460px] shrink-0 overflow-hidden rounded-card text-white xl:h-[min(62vh,780px)]" style={{ background: previewBackgrounds[background] }}>
        <SceneAdapter
          ref={scene} catalog={catalog} designState={state.history.present} background={background}
          cameraInteractionMode={mode} selectedInstanceId={selectedInstanceId} onSelectInstance={onSelectInstance}
          availableAnchors={visible} selectedAnchor={port}
          onSelectAnchor={(instanceId, anchorId) => onSelectPort({ instanceId, anchorId })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={control} onClick={() => setCapture(scene.current?.capturePreview() ?? null)}>{labels.capture}</button>
        <button type="button" className={control} aria-pressed={allDots} onClick={() => setAllDots(value => !value)}>
          {allDots ? labels.allDots : labels.selectedDots}
        </button>
      </div>
      {capture === null && <p role="status" className="text-sm">{labels.captureUnavailable}</p>}
      {capture && <img className="w-48 rounded-card" alt={labels.captureAlt} src={capture} />}
      <label className="grid gap-1 text-sm">{labels.instance}
        <select className={control} value={selectedInstanceId ?? ''} onChange={event => onSelectInstance(event.target.value)}>
          {instances.map(instance => <option key={instance.id} value={instance.id}>
            {localizeProductName(catalog.productById[instance.productId], locale)} · {instance.id}
          </option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">{labels.anchor}
        <select className={control} value={optionIndex} onChange={event => onSelectPort(derived.ports[Number(event.target.value)] ?? null)}>
          <option value={-1}>{labels.chooseAnchor}</option>
          {derived.ports.map((option, index) => <option key={`${option.instanceId}/${option.anchorId}`} value={index}>
            {option.instanceId} · {option.anchorId}
          </option>)}
        </select>
      </label>
    </section>
  );
}
