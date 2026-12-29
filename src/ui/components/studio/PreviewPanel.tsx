import { useRef, useState, type RefObject } from 'react';
import type { StudioPort, StudioState } from '../../../application/studioController';
import type { AvailableAnchor } from '../../../domain/occupancy';
import type { CatalogProjection } from '../../../domain/controlledData';
import type { SemanticDesignState } from '../../../domain/semanticState';
import { previewBackgrounds, SceneAdapter, type PhysicsStatus, type SceneAdapterHandle } from '../../../scene/SceneAdapter';
import { useSceneCatalog } from '../../catalog/catalogContext';
import { useLocale } from '../../i18n/localeContext';
import { workspaceCopy } from '../../i18n/workspace';
import { studioWorkspace } from '../../i18n/studioWorkspace';
import { samePort } from '../../studio/placement';
import RakitCharm from '../shared/RakitCharm';
import { usePreviewFullscreen } from '../shared/usePreviewFullscreen';

const control = 'studio-canvas-control';

export default function PreviewPanel({ scene, catalog, state, ports, target, onSelectInstance, onSelectPort, onHistory, locked }: {
  readonly scene: RefObject<SceneAdapterHandle | null>;
  readonly catalog: CatalogProjection;
  readonly state: StudioState;
  readonly ports: readonly AvailableAnchor[];
  readonly target: StudioPort | null;
  readonly onSelectInstance: (instanceId: string) => void;
  readonly onSelectPort: (port: StudioPort) => void;
  readonly onHistory: (action: 'UNDO' | 'REDO') => void;
  readonly locked: boolean;
}) {
  const { locale, copy } = useLocale();
  const sceneCatalog = useSceneCatalog(catalog);
  const labels = workspaceCopy[locale];
  const studio = studioWorkspace[locale];
  const [mode, setMode] = useState<'orbit' | 'pan'>('orbit');
  const [background, setBackground] = useState<keyof typeof previewBackgrounds>('Dark');
  const [allDots, setAllDots] = useState(false);
  const [capture, setCapture] = useState<string | null | undefined>();
  const captureButton = useRef<HTMLButtonElement>(null);
  function dismissCapture() {
    setCapture(undefined);
    captureButton.current?.focus();
  }
  const { wrapper, fullscreenButton, entering, fullscreen, toggleFullscreen } = usePreviewFullscreen();
  // Physics belongs to the design it started on: any edit, save or dialog ends it.
  const [physicsFor, setPhysicsFor] = useState<SemanticDesignState | null>(null);
  const [physicsStatus, setPhysicsStatus] = useState<PhysicsStatus>('stopped');
  const physics = physicsFor === state.history.present && !locked;
  if (physicsFor && !physics) setPhysicsFor(null);
  const loadingPhysics = physics && physicsStatus !== 'running';
  function reportPhysics(status: PhysicsStatus) {
    setPhysicsStatus(status);
    if (status === 'stopped' || status === 'failed') setPhysicsFor(null);
  }
  const visible = ports.filter(port => allDots || port.instanceId === state.selectedInstanceId || samePort(port, target));
  const backgrounds = { Dark: labels.dark, Neutral: labels.neutral, Light: labels.light };

  return <section aria-labelledby="studio-preview-title" className="studio-panel studio-preview flex min-h-0 min-w-0 flex-col">
    <h2 id="studio-preview-title" className="studio-panel-title">{copy.studio.preview.title}</h2>
    <div ref={wrapper} className={`studio-preview-frame flex-1 ${fullscreen === 'overlay' ? 'fixed inset-0 z-[70]' : ''}`}
      data-preview-fullscreen={fullscreen ?? (entering ? 'entering' : undefined)}
      role={fullscreen === 'overlay' ? 'dialog' : undefined} aria-modal={fullscreen === 'overlay' ? true : undefined}
      aria-labelledby="studio-preview-title"
      onKeyDown={event => {
        if (event.key !== 'Escape' || capture === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        dismissCapture();
      }}>
      <div data-scene-viewport="" className="studio-scene-viewport absolute inset-0 overflow-hidden" style={{ background: previewBackgrounds[background] }}>
        <div className="absolute inset-0">
          <SceneAdapter ref={scene} catalog={sceneCatalog} designState={state.history.present}
            background={background} cameraInteractionMode={mode} selectedInstanceId={state.selectedInstanceId}
            onSelectInstance={onSelectInstance} availableAnchors={physics ? [] : visible} selectedAnchor={target}
            physics={physics} onPhysicsStatus={reportPhysics}
            loading={<div className="rakit-tunda absolute inset-0 grid place-content-center justify-items-center gap-3 p-4 text-center">
              <RakitCharm className="h-32 w-32" />
              <p role="status" className="rounded-pill bg-paper-white/90 px-4 py-2 text-xs text-deep-ink">{labels.previewLoading}</p>
            </div>}
            onSelectAnchor={(instanceId, anchorId) => onSelectPort({ instanceId, anchorId })} />
        </div>
      </div>
      <div className="studio-overlay studio-overlay-history" role="group" aria-label={studio.historyControls}>
        <button type="button" className={control} disabled={locked || !state.history.past.length}
          aria-keyshortcuts="Control+Z Meta+Z" onClick={() => onHistory('UNDO')}>{labels.undo}</button>
        <button type="button" className={control} disabled={locked || !state.history.future.length}
          onClick={() => onHistory('REDO')}>{labels.redo}</button>
      </div>
      <div className="studio-overlay studio-overlay-view" role="group" aria-label={studio.previewControls}>
        <label className="studio-canvas-background"><span>{labels.background}</span>{' '}
          <select value={background} onChange={event => setBackground(event.target.value as keyof typeof previewBackgrounds)}>
            {(Object.keys(previewBackgrounds) as (keyof typeof previewBackgrounds)[]).map(key =>
              <option key={key} value={key}>{backgrounds[key]}</option>)}
          </select>
        </label>
        <button ref={captureButton} type="button" className={control} aria-expanded={capture !== undefined}
          aria-controls={capture !== undefined ? 'studio-capture' : undefined} onClick={() => {
            if (capture !== undefined) dismissCapture();
            else setCapture(scene.current?.capturePreview() ?? null);
          }}>{labels.capture}</button>
        <button ref={fullscreenButton} type="button" className={control} aria-pressed={!!fullscreen} disabled={entering}
          onClick={() => void toggleFullscreen()}>{fullscreen ? copy.studio.preview.exitFullscreen : copy.studio.preview.fullscreen}</button>
      </div>
      {capture !== undefined && <div id="studio-capture" className="studio-capture" aria-label={labels.captureAlt} role="region">
        {capture ? <><img src={capture} alt={labels.captureAlt} />
          <a className="studio-button block text-center" download="orbie-design.png" href={capture}>{copy.order.download}</a></>
          : <p role="status">{labels.captureUnavailable}</p>}
        <button type="button" className="studio-button" onClick={dismissCapture}>{copy.order.close}</button>
      </div>}
      <div className="studio-overlay-bottom">
        {(physics && !loadingPhysics || physicsStatus === 'failed') && <p role="status" className="studio-physics-hint"
          data-fade={physics || undefined}>
          {physics ? studio.physicsHint : studio.physicsFailed}
        </p>}
        <div className="studio-overlay studio-overlay-navigation" role="group" aria-label={studio.cameraControls}>
          <button type="button" className={control} aria-pressed={mode === 'orbit'} onClick={() => setMode('orbit')}>{labels.orbit}</button>
          <button type="button" className={control} aria-pressed={mode === 'pan'} onClick={() => setMode('pan')}>{labels.pan}</button>
          <button type="button" className={control} onClick={() => scene.current?.resetView()}>{labels.reset}</button>
          {physics ? <button type="button" className={control} disabled={loadingPhysics}
            onClick={() => scene.current?.shake?.()}>{studio.physicsShake}</button>
            : <button type="button" className={control} aria-pressed={allDots} onClick={() => setAllDots(value => !value)}>
              {allDots ? studio.allDots : studio.selectedDots}
            </button>}
          <button type="button" className={`${control} inline-flex items-center gap-1.5`} data-action="toggle-physics" disabled={locked}
            aria-pressed={physics} aria-busy={loadingPhysics} onClick={() => {
              setPhysicsStatus('stopped');
              setPhysicsFor(physics ? null : state.history.present);
            }}>{loadingPhysics && <RakitCharm mini className="h-4 w-4" />}{loadingPhysics ? studio.physicsLoading : studio.physics}</button>
        </div>
      </div>
    </div>
  </section>;
}
