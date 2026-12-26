import type { SceneAdapterHandle } from '../../scene/SceneAdapter';
import type { SaveOptions } from '../../application/studioPersistenceController';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { historyShortcut, redoDesign } from '../../app/designHistory';
import { isArchived, isColorArchived, offeredColors, offeredDesignId } from '../../application/catalogAvailability';
import type { BridgeSize } from '../../application/studioController';
import type { Product, ValidatedReferenceContext } from '../../domain/controlledData';
import { useAvailability } from '../catalog/catalogContext';
import LicheraCatalogCard from '../components/catalog/LicheraCatalogCard';
import CatalogNotice from '../catalog/CatalogNotice';
import OrderSummaryDialog from '../components/order/OrderSummaryDialog';
import CatalogPanel from '../components/studio/CatalogPanel';
import CompositionSummary from '../components/studio/CompositionSummary';
import InspectorPanel from '../components/studio/InspectorPanel';
import MvpBanner from '../components/studio/MvpBanner';
import PreviewPanel from '../components/studio/PreviewPanel';
import StudioNotice from '../components/studio/StudioNotice';
import WorkspaceToolbar from '../components/studio/WorkspaceToolbar';
import { ROUTE_PATHS } from '../config/routes';
import { localizeColorLabel, localizeProductName, replaceTemplate } from '../format/display';
import { catalogCopy } from '../i18n/catalog';
import { useLocale } from '../i18n/localeContext';
import { useAccountHandle } from '../studio/accountContext';
import { workspaceCopy } from '../i18n/workspace';
import Navbar from '../layout/Navbar';
import { useScrollReveal } from '../layout/useScrollReveal';
import type { StudioControllerHandle } from '../studio/useStudioController';

const compactButton = 'rounded-pill border border-chrome-silver bg-paper-white px-3 py-2 text-xs font-semibold disabled:opacity-50';

export default function Studio({ context, studio, scene, options }: {
  readonly context: ValidatedReferenceContext;
  readonly studio: StudioControllerHandle;
  readonly scene: RefObject<SceneAdapterHandle | null>;
  readonly options: SaveOptions;
}) {
  const { locale, copy } = useLocale();
  const labels = workspaceCopy[locale];
  const navigate = useNavigate();
  const location = useLocation();
  const handoff = useRef<string | undefined>(undefined);
  const { state, derived, dispatch, controller, session } = studio;
  // The account banner already says this, with the buttons to act on it.
  const bannerShown = useAccountHandle()?.state.status === 'expired' && session.notice === 'unauthenticated';
  const { catalog } = context;
  const { candidateProduct, bridgeAvailable, bridgeRings } = derived;
  const availability = useAvailability();
  // Archived while it was picked: still shown, but it cannot be added any more.
  const choiceArchived = !!candidateProduct && !!state.candidate && (isArchived(availability, candidateProduct.id) ||
    isColorArchived(availability, candidateProduct.id, state.candidate.colorId));
  const ringArchived = (size: BridgeSize) => {
    const ring = bridgeRings[size];
    return ring !== null && isArchived(availability, ring);
  };
  const ringName = (size: BridgeSize) => {
    const ring = bridgeRings[size];
    return ring === null ? '' : localizeProductName(catalog.productById[ring], locale);
  };
  const selectedCharm = derived.selectedProduct?.role === 'charm' ? derived.selectedInstance : null;
  const charmActions = (product: Product, colorId: string | undefined, unavailable: boolean) => {
    const selected = !!state.candidate && state.candidate.productId === product.id && state.candidate.colorId === colorId;
    const direct = selected && derived.directAvailable;
    const canBridge = selected && derived.canBridge;
    const bridge = canBridge && bridgeAvailable[state.bridgeSize] && !ringArchived(state.bridgeSize);
    const openPort = selected && derived.ports.length > 0;
    return <div className="grid gap-2 text-xs" data-charm-actions={product.id}>
      {canBridge && !direct && <label className="grid gap-1">{labels.bridge}
        <select className={compactButton} value={state.bridgeSize}
          onChange={event => dispatch({ type: 'SET_BRIDGE_SIZE', size: event.target.value as BridgeSize })}>
          <option value="auto">{labels.auto}</option>
          <option value="10mm" disabled={!bridgeAvailable['10mm'] || ringArchived('10mm')}>{ringName('10mm')}</option>
          <option value="6mm" disabled={!bridgeAvailable['6mm'] || ringArchived('6mm')}>{ringName('6mm')}</option>
        </select>
      </label>}
      {selected && derived.requiresBridge && <p>{derived.resinSiblingBridge ? copy.studio.preview.resinSiblingBridge : labels.required}</p>}
      {selected && !derived.ports.length && <p role="status">{labels.noPorts}</p>}
      {selectedCharm ? <div className="flex flex-wrap gap-2">
        <button type="button" className={compactButton} data-action="swap-selected-charm"
          disabled={unavailable || !colorId}
          onClick={() => { if (colorId) dispatch({ type: 'SWAP_CHARM', instanceId: selectedCharm.id, productId: product.id, colorId }); }}>
          {copy.studio.inspector.swapSelectedCharm}
        </button>
        {openPort && <button type="button" className={compactButton} data-action="add-as-new"
          disabled={unavailable || !(direct || bridge)}
          onClick={() => dispatch({ type: 'ATTACH', bridge: !direct })}>
          {copy.studio.inspector.addAsNew}
        </button>}
      </div> : <button type="button" className={compactButton} disabled={unavailable || !(direct || bridge)}
        onClick={() => dispatch({ type: 'ATTACH', bridge: !direct })}>{copy.lichera.add}</button>}
    </div>;
  };
  const orderTrigger = useRef<HTMLButtonElement>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  useScrollReveal(main, ROUTE_PATHS.studio);

  useEffect(() => {
    if (handoff.current !== location.key) {
      handoff.current = location.key;
      const choice = location.state?.licheraChoice;
      const product = typeof choice?.productId === 'string' ? catalog.productById[choice.productId] : undefined;
      if (product?.series && typeof choice.colorId === 'string' && !isArchived(availability, product.id) &&
          !isColorArchived(availability, product.id, choice.colorId) &&
          product.allowedColors.some(color => color.colorId === choice.colorId)) {
        dispatch({ type: 'SET_ACTIVE_TAB', tab: 'charm' });
        dispatch({ type: 'PICK_PRODUCT', productId: product.id, colorId: choice.colorId });
        return;
      }
    }
    if (state.activeTab !== 'charm' || state.candidate) return;
    const first = catalog.selectableCards.find(product => product.series && !isArchived(availability, product.id) &&
      offeredDesignId(product, availability));
    const colorId = first && offeredDesignId(first, availability);
    if (first && colorId) dispatch({ type: 'PICK_PRODUCT', productId: first.id, colorId });
  }, [catalog, availability, dispatch, location, state.activeTab, state.candidate]);

  async function openOrder(trigger: HTMLButtonElement) {
    orderTrigger.current = trigger;
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
    setOrderOpen(true);
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (orderOpen || controller.getSnapshot().dialog || controller.getSnapshot().busy) return;
      if (event.defaultPrevented || event.isComposing) return;
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
            document.fullscreenElement || document.querySelector('[data-preview-fullscreen], dialog[open]') ||
            event.composedPath().some(target => target instanceof HTMLElement &&
              (target.isContentEditable || target.matches('input, textarea, select')))) return;
        if (controller.requestComponentDelete()) event.preventDefault();
        return;
      }
      const action = historyShortcut(event, event.target instanceof HTMLElement ? event.target : null);
      if (!action) return;
      event.preventDefault();
      dispatch({ type: action === redoDesign ? 'REDO' : 'UNDO' });
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [controller, dispatch, orderOpen]);

  return (
    <div className="flex min-h-dvh flex-col bg-frost-white text-deep-ink xl:h-dvh xl:overflow-hidden">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-pill focus:bg-paper-white focus:px-4 focus:py-2">
        {locale === 'en' ? 'Skip to main content' : 'Lewati ke konten utama'}
      </a>
      <Navbar />
      <CatalogNotice />
      <WorkspaceToolbar
        copy={copy.studio.toolbar} identities={context.identities}
        onOpen={() => navigate(ROUTE_PATHS.saved)} session={session}
        onName={controller.editName} onSave={mode => void controller.save(mode, options)}
        onReset={() => void controller.reset()}
        canUndo={state.history.past.length > 0} canRedo={state.history.future.length > 0}
        onUndo={() => dispatch({ type: 'UNDO' })} onRedo={() => dispatch({ type: 'REDO' })}
      />
      <MvpBanner copy={copy.studio.banner} />

      <main ref={main} id="main" tabIndex={-1} className="min-h-0 flex-1 px-4 pb-4 pt-4 sm:px-8">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:h-full xl:grid-cols-[minmax(0,25fr)_minmax(0,42fr)_minmax(0,33fr)]">
          <CatalogPanel
            copy={copy} locale={locale} catalog={catalog} designState={state.history.present}
            activeTab={state.activeTab} candidateId={state.candidate?.productId}
            candidateColorId={state.candidate?.colorId}
            charmActions={charmActions}
            onTabChange={tab => dispatch({ type: 'SET_ACTIVE_TAB', tab })}
            onPick={product => dispatch({ type: 'PICK_PRODUCT', productId: product.id })}
            lichera={<LicheraCatalogCard letters={catalog.selectableCards.filter(product => product.series)}
              picked={candidateProduct?.series ? state.candidate ?? undefined : undefined}
              onPick={choice => dispatch({ type: 'PICK_PRODUCT', ...choice })}
              actions={charmActions} />}
          >
            {!candidateProduct?.series && <section className="grid shrink-0 gap-2 border-t border-chrome-silver/70 px-5 py-3 text-sm" aria-label={labels.attachment}>
              {candidateProduct && state.candidate ? <>
                <label className="grid gap-1">{labels.finish}
                  <select className={compactButton} value={state.candidate.colorId}
                    onChange={event => dispatch({ type: 'SET_CANDIDATE_COLOR', colorId: event.target.value })}>
                    {offeredColors(candidateProduct, availability, state.candidate.colorId).map(color => <option value={color.colorId} key={color.colorId}>
                      {localizeColorLabel(color, locale)}
                    </option>)}
                  </select>
                </label>
                {choiceArchived && <p role="status" className="text-xs">{catalogCopy[locale].archivedChoice}</p>}
                {state.activeTab === 'base' ? (
                  <button type="button" className={compactButton} disabled={!derived.canSwapBase || choiceArchived} onClick={() => dispatch({ type: 'SWAP_BASE' })}>
                    {labels.swapBase}
                  </button>
                ) : <>
                  {derived.canBridge && <label className="grid gap-1">{labels.bridge}
                    <select className={compactButton} value={state.bridgeSize}
                      onChange={event => dispatch({ type: 'SET_BRIDGE_SIZE', size: event.target.value as BridgeSize })}>
                      <option value="auto">{labels.auto}</option>
                      <option value="10mm" disabled={!bridgeAvailable['10mm'] || ringArchived('10mm')}>{ringName('10mm')}</option>
                      <option value="6mm" disabled={!bridgeAvailable['6mm'] || ringArchived('6mm')}>{ringName('6mm')}</option>
                    </select>
                  </label>}
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={compactButton} disabled={!derived.directAvailable || choiceArchived}
                      aria-describedby={derived.requiresBridge ? 'bridge-required' : undefined}
                      onClick={() => dispatch({ type: 'ATTACH', bridge: false })}>{labels.attach}</button>
                    {derived.canBridge && <button type="button" className={compactButton} disabled={!bridgeAvailable[state.bridgeSize] || choiceArchived || ringArchived(state.bridgeSize)}
                      onClick={() => dispatch({ type: 'ATTACH', bridge: true })}>{labels.attachBridge}</button>}
                    {derived.canSwapChain && <button type="button" className={compactButton} disabled={choiceArchived}
                      onClick={() => dispatch({ type: 'SWAP_CHAIN' })}>{labels.swapChain}</button>}
                  </div>
                  {derived.requiresBridge && <p id="bridge-required" className="text-xs">{derived.resinSiblingBridge ? copy.studio.preview.resinSiblingBridge : labels.required}</p>}
                  {derived.canBridge && bridgeAvailable[state.bridgeSize] && ringArchived(state.bridgeSize) && <p role="status" className="text-xs">
                    {replaceTemplate(catalogCopy[locale].archivedRing, { name: ringName(state.bridgeSize) })}
                  </p>}
                  {!derived.ports.length && <p role="status" className="text-xs">{labels.noPorts}</p>}
                </>}
              </> : <p>{labels.none}</p>}
            </section>}
          </CatalogPanel>

          <PreviewPanel scene={scene} catalog={catalog} state={state} derived={derived}
            onSelectInstance={instanceId => dispatch({ type: 'SELECT_INSTANCE', instanceId })}
            onSelectPort={port => dispatch({ type: 'SELECT_PORT', port })} />

          <div data-aos="fade" className="grid gap-4 md:col-span-2 md:grid-cols-2 xl:col-span-1 xl:flex xl:min-h-0 xl:flex-col xl:overflow-y-auto">
            <InspectorPanel
              selectedInstance={derived.selectedInstance} catalog={catalog} fixtureCompatibility={derived.fixtureCompatibility}
              canRemove={derived.canRemove && !session.busy && !session.dialog} onRemove={() => controller.requestComponentDelete()}
              onColorChange={colorId => dispatch({ type: 'SET_INSTANCE_COLOR', colorId })}
              onSwapCharm={choice => {
                if (derived.selectedInstance) dispatch({ type: 'SWAP_CHARM', instanceId: derived.selectedInstance.id, ...choice });
              }}
              onCheckCompatibility={() => dispatch({ type: 'CHECK_SELECTED_COMPATIBILITY' })}
              onUnsupportedScope={() => dispatch({ type: 'SHOW_UNSUPPORTED_SCOPE', capability: 'freeform-editing' })}
            />
            <CompositionSummary copy={copy} locale={locale} catalog={catalog} designState={state.history.present}
              chainOccupancies={derived.chainOccupancies} pricing={derived.pricing}
              starterSimulatedPriceIdr={context.starterSimulatedPriceIdr}
              onOrder={(trigger) => void openOrder(trigger)} />
          </div>
        </div>
      </main>
      <StudioNotice notice={state.notice} persistenceNotice={bannerShown ? null : session.notice} copy={copy.studio.notice}
        onDismiss={() => session.notice ? controller.dismissNotice() : dispatch({ type: 'DISMISS_NOTICE' })} />
      <OrderSummaryDialog
        open={orderOpen}
        designState={state.history.present}
        catalog={catalog}
        displayName={session.displayName}
        pngSource={{
          kind: 'studio',
          capture: () => scene.current?.capturePreview({ useDefaultView: true }) ?? null,
        }}
        returnFocusTo={orderTrigger}
        onClose={() => setOrderOpen(false)}
      />
    </div>
  );
}
