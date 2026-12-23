import type { ValidatedReferenceContext } from '../../../domain/controlledData';
import { useCallback, useId, useState, type KeyboardEvent } from 'react';
import { STAGE_PARTS, STAGE_RENDERER } from '../../config/stageParts';
import { useLocale } from '../../i18n/localeContext';
import { CapsuleButton, Pill, Sparkle } from '../shared/primitives';
import GlbStageRenderer from './GlbStageRenderer';
import SvgStageRenderer from './SvgStageRenderer';
import { useStageController } from './useStageController';

/**
 * Interactive 3D Viewport Stage — DESIGN.md §6.1 (kolom tengah Hero).
 */
export default function Interactive3DStage({ context }: { readonly context: ValidatedReferenceContext }) {
  const { copy } = useLocale();
  const stage = copy.home.stage;
  const hintId = useId();
  const [engine, setEngine] = useState<'glb' | 'svg'>(STAGE_RENDERER === 'glb' ? 'glb' : 'svg');
  const [live, setLive] = useState<{ id: number; text: string } | null>(null);

  const {
    cameraRef,
    exploded,
    setExploded,
    autoRotate,
    setAutoRotate,
    reducedMotion,
    nudgeCamera,
    spinCamera,
    rotateBy,
    resetCamera,
  } = useStageController();

  const announce = useCallback((text: string) => setLive({ id: Date.now(), text }), []);

  const handleToggleExploded = () => {
    const next = !exploded;
    setExploded(next);
    announce(next ? stage.live.exploded : stage.live.assembled);
  };

  const handleToggleAutoRotate = () => {
    if (reducedMotion) {
      rotateBy(Math.PI / 4);
      announce(stage.live.rotateStep);
      return;
    }
    const next = !autoRotate;
    setAutoRotate(next);
    announce(next ? stage.live.rotateOn : stage.live.rotateOff);
  };

  const handleResetCamera = () => {
    resetCamera();
    announce(stage.live.reset);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      nudgeCamera(-0.26, 0);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      nudgeCamera(0.26, 0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      nudgeCamera(0, 0.08);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      nudgeCamera(0, -0.08);
    }
  };

  const sharedRendererProps = {
    copy: stage,
    exploded,
    autoRotate,
    reducedMotion,
    cameraRef,
    nudgeCamera,
    spinCamera,
  };

  return (
    <div className="relative mx-auto flex w-full max-w-[540px] flex-col rounded-panel border border-chrome-silver bg-paper-white p-4 sm:p-6 lg:aspect-[80/97] lg:min-h-[min(568px,calc(100vh_-_140px))] lg:max-h-[min(640px,calc(100vh_-_140px))] xl:max-w-[580px]">
      <Sparkle className="pointer-events-none absolute -left-2 -top-2 z-10 h-4 w-4 text-lilac" />
      <Sparkle className="pointer-events-none absolute -right-2 -top-2 z-10 h-4 w-4 text-bubblegum-pink" />
      <Sparkle className="pointer-events-none absolute -bottom-2 -left-2 z-10 h-4 w-4 text-ice-cyan" />
      <Sparkle className="pointer-events-none absolute -bottom-2 -right-2 z-10 h-5 w-5 text-lilac" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Pill tone="soft" className="bg-paper-white">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-bubblegum-pink" />
          {stage.title}
        </Pill>
        <Pill tone="co-brand" className="font-display">
          {stage.badge}
        </Pill>
      </div>

      <div
        role="group"
        tabIndex={0}
        aria-label={stage.aria}
        aria-describedby={hintId}
        onKeyDown={handleKeyDown}
        className="canvas-grid relative mt-4 min-h-[340px] flex-1 overflow-hidden rounded-card border border-chrome-silver/70 sm:min-h-[380px] lg:min-h-0"
      >
        {engine === 'glb' ? (
          <GlbStageRenderer context={context} {...sharedRendererProps} onFallback={() => setEngine('svg')} />
        ) : (
          <SvgStageRenderer {...sharedRendererProps} />
        )}
        <Sparkle className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-lilac" />
        <Sparkle className="pointer-events-none absolute bottom-3 right-3 h-5 w-5 text-ice-cyan" />
      </div>

      {engine === 'svg' && <p className="mt-2 text-center text-xs">{stage.illustration}</p>}
      <ul className="sr-only">
        {STAGE_PARTS.filter(part => engine === 'svg' || context.starter.instances.some(
          instance => context.catalog.productById[instance.productId].role === part.id)).map((part) => (
          <li key={part.id}>{stage.callouts[part.id]}</li>
        ))}
      </ul>

      <p id={hintId} className="mt-3 text-center text-xs leading-relaxed text-ink-muted">
        {stage.hint}
      </p>

      <div className="mt-3 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
        <div
          role="group"
          aria-label={stage.actionGroup}
          className="flex items-center justify-center sm:justify-start"
        >
          <CapsuleButton
            variant="primary-add"
            size="sm"
            onClick={handleToggleExploded}
            aria-pressed={exploded}
          >
            {exploded ? stage.actionCollapse : stage.actionExplode}
          </CapsuleButton>
        </div>

        <div aria-hidden="true" className="h-px w-full shrink-0 bg-chrome-silver sm:h-8 sm:w-px" />

        <div
          role="group"
          aria-label={stage.cameraGroup}
          className="flex flex-wrap items-center justify-center gap-2 sm:justify-end"
        >
          <CapsuleButton
            variant="secondary"
            size="sm"
            onClick={handleToggleAutoRotate}
            aria-pressed={reducedMotion ? undefined : autoRotate}
          >
            {stage.autoRotate}
          </CapsuleButton>
          <CapsuleButton variant="secondary" size="sm" onClick={handleResetCamera}>
            {stage.resetCamera}
          </CapsuleButton>
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {live?.text}
      </p>
    </div>
  );
}
