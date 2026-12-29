import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { CloudResult, CloudServices, SharedDesign } from '../../application/cloudPorts';
import { buildOrderSummaryText } from '../../application/orderSummary';
import type { ValidatedReferenceContext } from '../../domain/controlledData';
import { restoreSavedDesignV3 } from '../../domain/savedDesignRestore';
import type { SemanticDesignState } from '../../domain/semanticState';
import ArchivedNotice from '../catalog/ArchivedNotice';
import { useSceneCatalog } from '../catalog/catalogContext';
import { previewBackgrounds, SceneAdapter, type SceneAdapterHandle } from '../../scene/SceneAdapter';
import RakitCharm from '../components/shared/RakitCharm';
import { usePreviewFullscreen } from '../components/shared/usePreviewFullscreen';
import { ROUTE_PATHS } from '../config/routes';
import { formatSimulatedIdr } from '../format/display';
import { useScrollReveal } from '../layout/useScrollReveal';
import { cloudCopy } from '../i18n/cloud';
import { useLocale } from '../i18n/localeContext';
import { workspaceCopy } from '../i18n/workspace';

export type SharedState =
  | { readonly kind: 'loading' | 'gone' | 'incompatible' | 'network' | 'unavailable' }
  | { readonly kind: 'ready'; readonly name: string; readonly design: SemanticDesignState };

/** Nothing from the server is shown before the domain guard has accepted it. */
export function toSharedState(result: CloudResult<SharedDesign>, { starter, catalog }: ValidatedReferenceContext): SharedState {
  if (!result.ok) return { kind: result.code === 'gone' ? 'gone' : 'network' };
  const restored = restoreSavedDesignV3(starter, result.value.payload, catalog);
  return restored.ok ? { kind: 'ready', name: result.value.displayName, design: restored.design } : { kind: 'incompatible' };
}

/** Public page of a shared design. Works without an account and never changes the original. */
export default function DesainBersama({ context, cloud, onCopy }: {
  readonly context: ValidatedReferenceContext;
  readonly cloud: CloudServices | null;
  readonly onCopy: (design: SemanticDesignState, name: string) => void;
}) {
  const { shareCode = '' } = useParams();
  const [state, setState] = useState<SharedState>({ kind: cloud ? 'loading' : 'unavailable' });
  const request = useRef(0);
  // Read when the answer arrives: a new price must not load the shared design again.
  const latest = useRef(context);
  useEffect(() => { latest.current = context; }, [context]);

  const load = useCallback(async () => {
    if (!cloud) return;
    const id = ++request.current;
    setState({ kind: 'loading' });
    const result = await cloud.shared(shareCode);
    if (id === request.current) setState(toSharedState(result, latest.current));
  }, [cloud, shareCode]);

  useEffect(() => {
    void load();
    return () => { request.current++; };
  }, [load]);

  return <SharedDesignView state={state} context={context} onRetry={() => void load()} onCopy={onCopy} />;
}

const control = 'rounded-pill border border-chrome-silver bg-paper-white px-3 py-1.5 text-sm';

export function SharedDesignView({ state, context, onRetry, onCopy }: {
  readonly state: SharedState;
  readonly context: ValidatedReferenceContext;
  readonly onRetry: () => void;
  readonly onCopy: (design: SemanticDesignState, name: string) => void;
}) {
  const { locale } = useLocale();
  const labels = cloudCopy[locale];
  if (state.kind !== 'ready') {
    const text = {
      loading: labels.sharedLoading, gone: labels.sharedGone, incompatible: labels.sharedIncompatible,
      network: labels.sharedNetwork, unavailable: labels.sharedUnavailable,
    }[state.kind];
    return (
      <section data-shared-design={state.kind} className={`mx-auto grid max-w-xl justify-items-center gap-5 px-5 py-24 text-center text-deep-ink ${state.kind === 'loading' ? 'rakit-tunda' : ''}`}>
        {state.kind === 'loading' && <RakitCharm className="h-32 w-32" />}
        <p role={state.kind === 'loading' ? 'status' : 'alert'} className="font-display text-xl font-semibold">{text}</p>
        {state.kind === 'network' && <button type="button" className={control} onClick={onRetry}>{labels.retry}</button>}
        {state.kind !== 'loading' && <Link to={ROUTE_PATHS.studio} className="orbie-btn orbie-btn--pink px-5 py-2.5 text-sm">{labels.toStudio}</Link>}
      </section>
    );
  }
  return <ReadOnlyDesign name={state.name} design={state.design} context={context} onCopy={onCopy} />;
}

const ignoreSelection = () => {};

function ReadOnlyDesign({ name, design, context: { catalog }, onCopy }: {
  readonly name: string;
  readonly design: SemanticDesignState;
  readonly context: ValidatedReferenceContext;
  readonly onCopy: (design: SemanticDesignState, name: string) => void;
}) {
  const { locale, copy } = useLocale();
  const labels = cloudCopy[locale];
  const scene = useRef<SceneAdapterHandle>(null);
  const sceneCatalog = useSceneCatalog(catalog);
  // This part mounts after the server answered, so the layout's own reveal has already run.
  const page = useRef<HTMLDivElement>(null);
  useScrollReveal(page, name);
  const { wrapper, fullscreenButton, entering, fullscreen, toggleFullscreen } = usePreviewFullscreen();
  const summary = useMemo(() => buildOrderSummaryText({ designState: design, catalog, locale, displayName: name, fulfillmentMode: 'assemble-for-me' }),
    [design, catalog, locale, name]);

  return (
    <div ref={page} data-shared-design="ready" className="mx-auto max-w-[1140px] px-5 pb-12 pt-8 text-deep-ink sm:px-6 lg:px-8">
      <header data-aos="up" className="mb-5">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.06em]">{labels.sharedEyebrow}</p>
        <h1 id="shared-title" className="font-display text-[30px] font-bold leading-tight [overflow-wrap:anywhere] sm:text-[38px]">{name}</h1>
        <p className="mt-2 text-sm text-deep-ink/75">{labels.sharedReadOnly}</p>
      </header>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div ref={wrapper} className={`studio-preview-surface ${fullscreen === 'overlay' ? 'fixed inset-0 z-50' : ''}`}
          data-preview-fullscreen={fullscreen ?? (entering ? 'entering' : undefined)} role={fullscreen === 'overlay' ? 'dialog' : undefined}
          aria-modal={fullscreen === 'overlay' ? true : undefined} aria-labelledby="shared-title">
          <div className="flex flex-wrap items-center gap-2">
            <button ref={fullscreenButton} type="button" className={control} aria-pressed={!!fullscreen} disabled={entering}
              onClick={() => void toggleFullscreen()}>{fullscreen ? copy.studio.preview.exitFullscreen : copy.studio.preview.fullscreen}</button>
            <button type="button" className={control} onClick={() => scene.current?.resetView()}>{workspaceCopy[locale].reset}</button>
          </div>
          <div data-scene-viewport="" className="studio-preview-stage rounded-card text-white" style={{ background: previewBackgrounds.Dark }}>
            <div className="absolute inset-0">
              <SceneAdapter ref={scene} catalog={sceneCatalog} designState={design} selectedInstanceId={null} onSelectInstance={ignoreSelection}
                loading={<div className="rakit-tunda absolute inset-0 grid place-content-center justify-items-center gap-3 p-4 text-center">
                  <RakitCharm className="h-32 w-32" />
                  <p role="status" className="rounded-pill bg-paper-white/90 px-4 py-2 text-xs text-deep-ink">{workspaceCopy[locale].previewLoading}</p>
                </div>} />
            </div>
          </div>
        </div>
        <section data-aos="up" aria-labelledby="shared-parts" className="h-fit rounded-panel border border-chrome-silver bg-paper-white p-5">
          <h2 id="shared-parts" className="font-display text-base font-semibold">{labels.parts}</h2>
          {summary.ok && <>
            <ul className="mt-3 divide-y divide-chrome-silver/50 text-sm">
              {summary.bom.map(line => <li key={`${line.productId}/${line.colorId}`} data-bom-line="" className="flex justify-between gap-3 py-2">
                <span>{line.quantity}× {line.productName} · {line.colorName}</span>
                <span className="shrink-0 tabular-nums">{formatSimulatedIdr(line.unitPriceIdr * line.quantity)}</span>
              </li>)}
            </ul>
            <p className="mt-3 flex justify-between gap-3 border-t border-chrome-silver pt-3 font-semibold">
              <span>{labels.total}</span><span className="tabular-nums">{formatSimulatedIdr(summary.totalIdr)}</span>
            </p>
            <p className="mt-1 text-xs text-deep-ink/70">{labels.simulated}</p>
          </>}
          <ArchivedNotice design={design} catalog={catalog} />
          <button type="button" data-persistence-trigger className="orbie-btn orbie-btn--pink mt-4 w-full px-4 py-2.5 text-sm" onClick={() => onCopy(design, name)}>{labels.copyEdit}</button>
          <p className="mt-2 text-xs text-deep-ink/70">{labels.copyHint}</p>
        </section>
      </div>
    </div>
  );
}
