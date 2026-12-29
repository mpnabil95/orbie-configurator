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
import { cycleSnapDotsMode, snapDotsLabel, visibleSnapDots, type SnapDotsMode } from '../../studio/snapDots';
import RakitCharm from '../shared/RakitCharm';
import { usePreviewFullscreen } from '../shared/usePreviewFullscreen';
import {
  BackgroundIcon, CaptureIcon, FullscreenIcon, OrbitIcon, PanIcon, PhysicsIcon, RedoIcon, ResetViewIcon, SnapDotsIcon, UndoIcon,
} from './StudioIcons';
import { StudioPortalNotch, StudioPortalOrnaments } from './StudioOrnaments';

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
  const [dotsMode, setDotsMode] = useState<SnapDotsMode>('selected');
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
  const visible = visibleSnapDots(ports, dotsMode, state.selectedInstanceId, target);
  const backgrounds = { Dark: labels.dark, Neutral: labels.neutral, Light: labels.light };
  const backgroundLabel = `${labels.background}: ${backgrounds[background]}`;
  const fullscreenLabel = fullscreen ? copy.studio.preview.exitFullscreen : copy.studio.preview.fullscreen;
  const physicsLabel = loadingPhysics ? studio.physicsLoading : studio.physics;

  return <section aria-labelledby="studio-preview-title" className="studio-panel studio-preview flex min-h-0 min-w-0 flex-col">
    <h2 id="studio-preview-title" className="sr-only">{copy.studio.preview.title}</h2>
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
              <p role="status" className="studio-preview-loading-label">{labels.previewLoading}</p>
            </div>}
            onSelectAnchor={(instanceId, anchorId) => onSelectPort({ instanceId, anchorId })} />
        </div>
      </div>
      <StudioPortalNotch label={copy.studio.preview.title} />
      <StudioPortalOrnaments />
      {/* Icon-only vertical tool dock on the left edge of the stage: history, then stage & export.
          Every button keeps its accessible name (aria-label + sr-only text) and adds a
          right-hand CSS tooltip, so nothing is lost for assistive tech or keyboard users. */}
      <div className="studio-dock">
        <div className="studio-dock-group" role="group" aria-label={studio.historyControls}>
          <button type="button" className="studio-dock-button" disabled={locked || !state.history.past.length}
            aria-keyshortcuts="Control+Z Meta+Z" aria-label={labels.undo} title={labels.undo} data-tooltip={labels.undo}
            onClick={() => onHistory('UNDO')}><UndoIcon /><span className="sr-only">{labels.undo}</span></button>
          <button type="button" className="studio-dock-button" disabled={locked || !state.history.future.length}
            aria-label={labels.redo} title={labels.redo} data-tooltip={labels.redo}
            onClick={() => onHistory('REDO')}><RedoIcon /><span className="sr-only">{labels.redo}</span></button>
        </div>
        <span className="studio-dock-divider" aria-hidden="true" />
        <div className="studio-dock-group" role="group" aria-label={studio.previewControls}>
          <label className="studio-dock-background" title={backgroundLabel} data-tooltip={backgroundLabel}>
            <BackgroundIcon /><span className="sr-only">{labels.background}</span>
            <select value={background} onChange={event => setBackground(event.target.value as keyof typeof previewBackgrounds)}>
              {(Object.keys(previewBackgrounds) as (keyof typeof previewBackgrounds)[]).map(key =>
                <option key={key} value={key}>{backgrounds[key]}</option>)}
            </select>
          </label>
          <button ref={captureButton} type="button" className="studio-dock-button" aria-expanded={capture !== undefined}
            aria-controls={capture !== undefined ? 'studio-capture' : undefined}
            aria-label={labels.capture} title={labels.capture} data-tooltip={labels.capture} onClick={() => {
              if (capture !== undefined) dismissCapture();
              else setCapture(scene.current?.capturePreview() ?? null);
            }}><CaptureIcon /><span className="sr-only">{labels.capture}</span></button>
          <button ref={fullscreenButton} type="button" className="studio-dock-button" aria-pressed={!!fullscreen} disabled={entering}
            aria-label={fullscreenLabel} title={fullscreenLabel} data-tooltip={fullscreenLabel}
            onClick={() => void toggleFullscreen()}><FullscreenIcon /><span className="sr-only">{fullscreenLabel}</span></button>
        </div>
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
          <span className="studio-mode-switch inline-flex items-center gap-1">
            <button type="button" className={control} aria-pressed={mode === 'orbit'} onClick={() => setMode('orbit')}><OrbitIcon />{labels.orbit}</button>
            <button type="button" className={control} aria-pressed={mode === 'pan'} onClick={() => setMode('pan')}><PanIcon />{labels.pan}</button>
          </span>
          <button type="button" className={control} onClick={() => scene.current?.resetView()}><ResetViewIcon />{labels.reset}</button>
          {physics ? <button type="button" className={control} disabled={loadingPhysics}
            onClick={() => scene.current?.shake?.()}>{studio.physicsShake}</button>
            : <button type="button" className={control} data-action="toggle-snap-dots" data-dots-mode={dotsMode}
              aria-pressed={dotsMode === 'all'} onClick={() => setDotsMode(cycleSnapDotsMode)}>
              <SnapDotsIcon />{snapDotsLabel(dotsMode, studio)}
            </button>}
          <button type="button" className={`${control} studio-physics-toggle`} data-action="toggle-physics" disabled={locked}
            aria-pressed={physics} aria-busy={loadingPhysics} aria-label={physicsLabel} title={physicsLabel}
            onClick={() => {
              setPhysicsStatus('stopped');
              setPhysicsFor(physics ? null : state.history.present);
            }}>
            {loadingPhysics ? <RakitCharm mini className="h-4 w-4" /> : <PhysicsIcon />}
            <span>{physicsLabel}</span>
          </button>
        </div>
      </div>
    </div>
  </section>;
}
