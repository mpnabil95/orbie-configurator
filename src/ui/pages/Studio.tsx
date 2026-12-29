import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { historyShortcut, redoDesign } from '../../app/designHistory';
import { isArchived, isColorArchived, offeredColors, offeredDesignId } from '../../application/catalogAvailability';
import { selectPlacementOptions, type BridgeSize, type StudioPort, type StudioRoleTab } from '../../application/studioController';
import type { SaveOptions } from '../../application/studioPersistenceController';
import type { Product, ValidatedReferenceContext } from '../../domain/controlledData';
import { listAvailableAnchors } from '../../domain/occupancy';
import { outputAnchor, requiresResinSiblingBridge } from '../../domain/semanticGraph';
import type { SceneAdapterHandle } from '../../scene/SceneAdapter';
import CatalogNotice from '../catalog/CatalogNotice';
import { useAvailability } from '../catalog/catalogContext';
import LicheraCatalogCard from '../components/catalog/LicheraCatalogCard';
import OrderSummaryDialog from '../components/order/OrderSummaryDialog';
import CatalogPanel from '../components/studio/CatalogPanel';
import CompositionSummary from '../components/studio/CompositionSummary';
import InspectorPanel from '../components/studio/InspectorPanel';
import PreviewPanel from '../components/studio/PreviewPanel';
import StudioNotice from '../components/studio/StudioNotice';
import { StudioChainOrnaments } from '../components/studio/StudioOrnaments';
import WorkspaceToolbar from '../components/studio/WorkspaceToolbar';
import '../components/studio/studioLayout.css';
import { ROUTE_PATHS, shareLink } from '../config/routes';
import { localizeColorLabel, localizeProductName, replaceTemplate } from '../format/display';
import { catalogCopy } from '../i18n/catalog';
import { cloudCopy } from '../i18n/cloud';
import { useLocale } from '../i18n/localeContext';
import { studioWorkspace } from '../i18n/studioWorkspace';
import { workspaceCopy } from '../i18n/workspace';
import Navbar from '../layout/Navbar';
import { useAccountHandle } from '../studio/accountContext';
import { copyText } from '../studio/copyText';
import { assemblyRows, preferredPlacement, samePort } from '../studio/placement';
import type { StudioControllerHandle } from '../studio/useStudioController';

const button = 'studio-button';
const bridgeSizes = ['auto', '10mm', '6mm'] as const;

export default function Studio({ context, studio, scene, options }: {
  readonly context: ValidatedReferenceContext;
  readonly studio: StudioControllerHandle;
  readonly scene: RefObject<SceneAdapterHandle | null>;
  readonly options: SaveOptions;
}) {
  const { locale, copy } = useLocale();
  const labels = studioWorkspace[locale];
  const workspace = workspaceCopy[locale];
  const navigate = useNavigate();
  const location = useLocation();
  const handoff = useRef<string | undefined>(undefined);
  const { state, derived, dispatch, controller, session } = studio;
  const { catalog } = context;
  const design = state.history.present;
  const availability = useAvailability();
  const account = useAccountHandle();
  const locked = session.busy || !!session.dialog;
  const bannerShown = account?.state.status === 'expired' && session.notice === 'unauthenticated';
  const [charmMode, setCharmMode] = useState<'resin' | 'metal'>('resin');
  const [orderOpen, setOrderOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const [explicit, setExplicit] = useState<StudioPort | null>(null);
  const [ringChoice, setRingChoice] = useState<{ key: string; value: 'direct' | BridgeSize } | null>(null);
  const orderTrigger = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const rows = useMemo(() => assemblyRows(design, catalog), [design, catalog]);
  const placements = useMemo(() => selectPlacementOptions(state, catalog, availability), [state, catalog, availability]);
  const allPorts = useMemo(() => listAvailableAnchors(design, catalog), [design, catalog]);
  const target = preferredPlacement(placements, explicit, state.selectedInstanceId, rows);
  const candidate = state.candidate;
  const product = derived.candidateProduct;
  const choiceArchived = !!candidate && (isArchived(availability, candidate.productId) ||
    isColorArchived(availability, candidate.productId, candidate.colorId));
  const targetKey = JSON.stringify([candidate, target?.port.instanceId, target?.port.anchorId]);
  const preferredRing = target?.direct ? 'direct' : bridgeSizes.find(size => target?.rings[size]);
  const requestedRing = ringChoice?.key === targetKey ? ringChoice.value : undefined;
  const route = requestedRing && (requestedRing === 'direct' ? target?.direct : target?.rings[requestedRing])
    ? requestedRing : preferredRing;

  const selected = derived.selectedInstance;
  const selectedCharm = derived.selectedProduct?.role === 'charm' ? selected : null;
  const parent = design.attachments.find(edge => edge.childInstance === selected?.id);
  const parentProduct = rows.find(row => row.instance.id === parent?.parentInstance)?.instance.productId;
  const linkedCloud = session.remote && account?.state.status === 'signed-in' && typeof session.linkedSlotId === 'string'
    ? session.slots?.find(slot => slot.kind === 'occupied' && slot.slotId === session.linkedSlotId) : undefined;
  const activeShare = linkedCloud?.kind === 'occupied' && !session.isDirty ? linkedCloud.metadata : null;

  function name(item: Product) { return localizeProductName(item, locale); }

  function portLabel(port: StudioPort) {
    const host = rows.find(row => row.instance.id === port.instanceId)?.instance;
    const slot = /^link-(\d+)(?:-(left|right))?$/.exec(port.anchorId);
    const anchorLabel = slot ? [
      replaceTemplate(labels.slot, { number: Number(slot[1]) }),
      slot[2] === 'left' ? labels.left : slot[2] === 'right' ? labels.right : '',
    ].filter(Boolean).join(' · ') : ({
      outer: host?.productId === 'connector-02-figure-8' ? labels.lower : labels.connection,
      'outer-2': labels.secondConnection, 'lower-eye': labels.lower, 'bottom-end': labels.lower,
      'left-eye': labels.left, 'right-eye': labels.right,
    } as Record<string, string>)[port.anchorId] ?? labels.connection;
    return host ? name(catalog.productById[host.productId]) + ' · ' + anchorLabel : anchorLabel;
  }

  function focusRow(id: string, focus = true) {
    requestAnimationFrame(() => {
      const row = [...(main.current?.querySelectorAll<HTMLButtonElement>('[data-assembly-instance]') ?? [])]
        .find(node => node.dataset.assemblyInstance === id);
      row?.scrollIntoView({ block: 'nearest' });
      if (focus) row?.focus({ preventScroll: true });
    });
  }

  const previous = useRef({ design, selected, parent });
  useEffect(() => {
    const before = previous.current;
    previous.current = { design, selected, parent };
    if (before.design !== design && before.selected && before.parent &&
        !design.instances.some(instance => instance.id === before.selected?.id) &&
        selected?.id === before.parent.parentInstance) focusRow(selected.id);
  }, [design, selected, parent]);

  useEffect(() => {
    if (explicit && !placements.some(option => samePort(option.port, explicit))) setExplicit(null);
  }, [explicit, placements]);

  useEffect(() => {
    if (state.history.past.length === 0 && state.history.future.length === 0) {
      setExplicit(null);
      setRingChoice(null);
    }
  }, [design, state.history.past.length, state.history.future.length]);

  useEffect(() => {
    if (handoff.current !== location.key) {
      handoff.current = location.key;
      const choice = location.state?.licheraChoice;
      const item = typeof choice?.productId === 'string' ? catalog.productById[choice.productId] : undefined;
      if (item?.series && typeof choice.colorId === 'string' && !isArchived(availability, item.id) &&
          !isColorArchived(availability, item.id, choice.colorId) &&
          item.allowedColors.some(color => color.colorId === choice.colorId)) {
        setCharmMode('resin');
        setExplicit(null);
        dispatch({ type: 'SET_ACTIVE_TAB', tab: 'charm' });
        dispatch({ type: 'PICK_PRODUCT', productId: item.id, colorId: choice.colorId });
        return;
      }
    }
    if (state.activeTab !== 'charm' || charmMode !== 'resin' || state.candidate?.productId && catalog.productById[state.candidate.productId]?.series) return;
    const first = catalog.selectableCards.find(item => item.series && !isArchived(availability, item.id) && offeredDesignId(item, availability));
    const colorId = first && offeredDesignId(first, availability);
    if (first && colorId) dispatch({ type: 'PICK_PRODUCT', productId: first.id, colorId });
  }, [catalog, availability, dispatch, location, state.activeTab, state.candidate, charmMode]);

  function clearPlacement() {
    setExplicit(null);
    setRingChoice(null);
  }

  function changeTab(tab: StudioRoleTab) {
    if (tab !== state.activeTab) clearPlacement();
    dispatch({ type: 'SET_ACTIVE_TAB', tab });
  }

  function changeCharmMode(next: 'resin' | 'metal') {
    if (next === charmMode) return;
    clearPlacement();
    setCharmMode(next);
    if (next === 'metal') {
      const first = catalog.selectableCards.find(item => item.role === 'charm' && !item.series &&
        !isArchived(availability, item.id) && offeredDesignId(item, availability));
      if (first) dispatch({ type: 'PICK_PRODUCT', productId: first.id, colorId: offeredDesignId(first, availability) });
    }
  }

  function selectInstance(id: string) {
    dispatch({ type: 'SELECT_INSTANCE', instanceId: id });
    focusRow(id, false);
  }

  function selectPort(port: StudioPort | null) {
    if (!locked && (!port || placements.some(option => samePort(option.port, port)))) {
      setExplicit(port);
      setRingChoice(null);
    }
  }

  function add() {
    if (!target || !route || locked) return;
    const live = controller.getSnapshot();
    if (live.busy || live.dialog || live.studio.candidate !== candidate) return;
    const current = selectPlacementOptions(live.studio, catalog, availability)
      .find(option => samePort(option.port, target.port));
    if (!current || !(route === 'direct' ? current.direct : current.rings[route])) return;
    dispatch({ type: 'SELECT_PORT', port: current.port });
    dispatch({ type: 'SET_BRIDGE_SIZE', size: route === 'direct' ? 'auto' : route });
    dispatch({ type: 'ATTACH', bridge: route !== 'direct' });
    const next = controller.getSnapshot().studio;
    if (next.history.present !== live.studio.history.present) {
      clearPlacement();
      if (next.selectedInstanceId) focusRow(next.selectedInstanceId);
    }
  }

  const quick = useMemo(() => {
    if (!selected || !derived.selectedProduct || !['connector', 'chain'].includes(derived.selectedProduct.role)) return null;
    const id = selected.id;
    const current = placements.find(option => option.port.instanceId === id && option.direct) ??
      placements.find(option => option.port.instanceId === id);
    if (current && candidate) return { ...candidate, tab: state.activeTab, port: current.port };
    const host = derived.selectedProduct;
    const hasOutput = host.anchors.some(anchor => outputAnchor(host, anchor) &&
      !design.attachments.some(edge => edge.parentInstance === id && edge.parentAnchor === anchor.id));
    if (!hasOutput) return null;
    for (const tab of ['connector', 'chain', 'charm'] as const) {
      for (const item of catalog.selectableCards) {
        if (item.role !== tab || isArchived(availability, item.id)) continue;
        const colorId = offeredDesignId(item, availability);
        if (!colorId) continue;
        const wanted = { productId: item.id, colorId };
        const result = selectPlacementOptions({ ...state, activeTab: tab, candidate: wanted }, catalog, availability, id);
        const option = result.find(choice => choice.direct) ?? result[0];
        if (option) return { ...wanted, tab, port: option.port };
      }
    }
    return null;
  }, [availability, candidate, catalog, derived.selectedProduct, design, placements, selected, state]);

  function focusCatalog() {
    requestAnimationFrame(() => {
      const workspaceNode = main.current;
      const card = workspaceNode?.querySelector<HTMLElement>(
        '[data-product-card][aria-pressed="true"], [data-lichera-letter][aria-pressed="true"]'
      ) ?? workspaceNode?.querySelector<HTMLElement>('[data-product-card], [data-studio-target-trigger]');
      card?.focus();
    });
  }

  async function openOrder(trigger: HTMLButtonElement) {
    orderTrigger.current = trigger;
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    setOrderOpen(true);
  }

  async function share() {
    if (!activeShare || !account || sharing) return;
    setSharing(true);
    setShareStatus('');
    const cloud = cloudCopy[locale];
    try {
      const result = activeShare.shareCode ? { ok: true as const, value: activeShare.shareCode }
        : await account.cloud.share(String(activeShare.slotId));
      if (result.ok) {
        const url = shareLink(result.value);
        setShareStatus(await copyText(url) ? cloud.linkCopied : replaceTemplate(cloud.linkReady, { url }));
      } else setShareStatus(cloud.errors[result.code]);
      await controller.refresh();
    } catch {
      setShareStatus(cloud.errors.network);
    } finally {
      setSharing(false);
    }
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (orderOpen || controller.getSnapshot().dialog || controller.getSnapshot().busy) return;
      if (event.defaultPrevented || event.isComposing) return;
      if (event.key === 'Escape') {
        const open = document.querySelector<HTMLDetailsElement>('.studio-shell .studio-disclosure[open]');
        if (open) {
          event.preventDefault();
          open.open = false;
          open.querySelector('summary')?.focus();
        }
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
            document.fullscreenElement || document.querySelector('[data-preview-fullscreen], dialog[open]') ||
            event.composedPath().some(item => item instanceof HTMLElement &&
              (item.isContentEditable || item.matches('input, textarea, select')))) return;
        if (controller.requestComponentDelete()) event.preventDefault();
        return;
      }
      const action = historyShortcut(event, event.target instanceof HTMLElement ? event.target : null);
      if (!action) return;
      event.preventDefault();
      clearPlacement();
      dispatch({ type: action === redoDesign ? 'REDO' : 'UNDO' });
    }
    function dismissOutside(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      for (const disclosure of document.querySelectorAll<HTMLDetailsElement>('.studio-shell .studio-disclosure[open]')) {
        if (!disclosure.contains(target)) disclosure.open = false;
      }
    }
    window.addEventListener('keydown', keydown);
    window.addEventListener('pointerdown', dismissOutside);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('pointerdown', dismissOutside);
    };
  }, [controller, dispatch, orderOpen]);

  const candidateVisible = !!product && (state.activeTab !== 'charm' || (charmMode === 'resin') === !!product.series);
  // Candidate placements keep dot clicks valid for the current part; outside an attachable
  // candidate the full design port list keeps Titik Sambung responsive from the default view.
  const attachableCandidate = candidateVisible && state.activeTab !== 'base' && product?.role !== 'base';
  const previewPorts = attachableCandidate ? placements.map(option => option.port) : allPorts;
  const bridgeName = (size: BridgeSize) => {
    const ringId = target?.rings[size];
    return ringId ? name(catalog.productById[ringId]) : '';
  };
  const needsBridge = target && !target.direct;
  const host = design.instances.find(instance => instance.id === target?.port.instanceId);
  const resinSibling = target && host && product &&
    requiresResinSiblingBridge(design, host.id, host.productId, target.port.anchorId, product.id);

  return <div className="studio-shell flex min-h-dvh flex-col bg-frost-white text-deep-ink">
    <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60]">
      {locale === 'en' ? 'Skip to main content' : 'Lewati ke konten utama'}
    </a>
    <StudioChainOrnaments />
    <Navbar />
    <div className="relative z-30"><CatalogNotice /></div>
    <WorkspaceToolbar onOpen={() => navigate(ROUTE_PATHS.saved)} session={session}
      onName={controller.editName} onSave={mode => void controller.save(mode, options)}
      onReset={() => { clearPlacement(); void controller.reset(); }}
      onShare={activeShare && !sharing ? () => void share() : undefined} shareStatus={shareStatus} />

    <main ref={main} id="main" tabIndex={-1} className="min-h-0 min-w-0 p-4">
      <div className="studio-grid">
        <CatalogPanel copy={copy} locale={locale} catalog={catalog} designState={design}
          activeTab={state.activeTab} candidateId={candidate?.productId}
          charmMode={charmMode} onCharmMode={changeCharmMode} onTabChange={changeTab}
          onPick={item => dispatch({ type: 'PICK_PRODUCT', productId: item.id,
            colorId: offeredDesignId(item, availability, candidate?.productId === item.id ? candidate.colorId : undefined) })}
          lichera={<LicheraCatalogCard studio letters={catalog.selectableCards.filter(item => item.series)}
            picked={product?.series ? candidate ?? undefined : undefined}
            onPick={choice => dispatch({ type: 'PICK_PRODUCT', ...choice })} />}
          target={state.activeTab !== 'base' && <div className="studio-target px-3 py-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span role="status">{labels.target}{target && candidateVisible ? ' · ' + portLabel(target.port) : ' · —'}</span>
              {!!placements.length && candidateVisible && <details className="studio-disclosure">
                <summary data-studio-target-trigger="" className={button + ' cursor-pointer list-none'}>{labels.change}</summary>
                <label className="grid gap-1 rounded-card border border-chrome-silver bg-paper-white p-2">
                  {workspace.anchor}
                  <select className={button} value={placements.findIndex(option => samePort(option.port, explicit))}
                    disabled={locked} onChange={event => selectPort(placements[Number(event.target.value)]?.port ?? null)}>
                    <option value={-1}>{labels.automatic}</option>
                    {placements.map(({ port }, index) => <option key={JSON.stringify(port)} value={index}>{portLabel(port)}</option>)}
                  </select>
                </label>
              </details>}
            </div>
            {candidateVisible && !target && <p role="status">{choiceArchived ? catalogCopy[locale].archivedChoice : labels.noTarget}</p>}
          </div>}>
          <div data-candidate-footer="" className="studio-candidate grid shrink-0 gap-1 px-3 py-2">
            {candidateVisible && candidate && product ? <>
              {!product.series && <label className="flex items-center justify-between gap-2 text-xs">{workspace.finish}
                <select className={button + ' min-w-0'} value={candidate.colorId} disabled={locked}
                  onChange={event => dispatch({ type: 'SET_CANDIDATE_COLOR', colorId: event.target.value })}>
                  {offeredColors(product, availability, candidate.colorId).map(color => <option key={color.colorId} value={color.colorId}
                    disabled={isColorArchived(availability, product.id, color.colorId)}>{localizeColorLabel(color, locale)}</option>)}
                </select>
              </label>}
              {target && Object.keys(target.rings).length > 0 && <details className="studio-disclosure text-xs">
                <summary className="cursor-pointer py-1">{workspace.bridge}{route && route !== 'direct' ? ' · ' + bridgeName(route) : ''}</summary>
                <label className="bottom-full grid gap-1 rounded-card border border-chrome-silver bg-paper-white p-2">
                  {workspace.bridge}
                  <select className={button} value={route} disabled={locked} onChange={event =>
                    setRingChoice({ key: targetKey, value: event.target.value as 'direct' | BridgeSize })}>
                    {target.direct && <option value="direct">{workspace.attach}</option>}
                    {bridgeSizes.map(size => target.rings[size] && <option key={size} value={size}>
                      {size === 'auto' ? workspace.auto + ' · ' : ''}{bridgeName(size)}
                    </option>)}
                  </select>
                  {needsBridge && (resinSibling || product.role === 'charm') && <p>{resinSibling ? copy.studio.preview.resinSiblingBridge : workspace.required}</p>}
                </label>
              </details>}
              {needsBridge && !target.rings.auto && <p role="status" className="text-xs">{labels.ringUnavailable}</p>}
              {choiceArchived && state.activeTab === 'base' && <p role="status" className="text-xs">{catalogCopy[locale].archivedChoice}</p>}
              {state.activeTab === 'base' ? <div className="studio-candidate-actions">
                <button type="button" className={button} disabled={locked || choiceArchived || !derived.canSwapBase}
                  onClick={() => dispatch({ type: 'SWAP_BASE' })}>{workspace.swapBase}</button>
              </div> : <div className="studio-candidate-actions">
                <button type="button" className={button + ' studio-add'} data-action="add-candidate"
                  disabled={locked || !target || !route} onClick={add}>{selectedCharm ? labels.addNew : labels.add}</button>
                {selectedCharm && product.role === 'charm' && <button type="button" className={button} data-action="swap-selected-charm"
                  disabled={locked || choiceArchived} onClick={() => dispatch({ type: 'SWAP_CHARM', instanceId: selectedCharm.id, ...candidate })}>
                  {copy.studio.inspector.swapSelectedCharm}
                </button>}
                {derived.canSwapChain && <button type="button" className={button} disabled={locked || choiceArchived}
                  onClick={() => dispatch({ type: 'SWAP_CHAIN' })}>{workspace.swapChain}</button>}
              </div>}
            </> : <p className="text-xs">{state.activeTab === 'charm' && charmMode === 'metal' ? labels.chooseAnother : labels.choose}</p>}
          </div>
        </CatalogPanel>

        <PreviewPanel scene={scene} catalog={catalog} state={state} ports={previewPorts}
          target={candidateVisible ? target?.port ?? null : null} locked={locked} onSelectInstance={selectInstance} onSelectPort={selectPort}
          onHistory={type => { clearPlacement(); dispatch({ type }); }} />

        <div className="studio-panel studio-right min-h-0 min-w-0">
          <InspectorPanel selectedInstance={selected} catalog={catalog} locked={locked}
            canRemove={derived.canRemove && !locked} onRemove={() => controller.requestComponentDelete()}
            onColorChange={colorId => dispatch({ type: 'SET_INSTANCE_COLOR', colorId })}
            onSwapCharm={choice => dispatch({ type: 'SWAP_CHARM', instanceId: selected?.id, ...choice })}
            onSwapBase={() => { changeTab('base'); focusCatalog(); }}
            onAttachHere={quick ? () => {
              changeTab(quick.tab);
              if (quick.tab === 'charm') setCharmMode(catalog.productById[quick.productId].series ? 'resin' : 'metal');
              dispatch({ type: 'PICK_PRODUCT', productId: quick.productId, colorId: quick.colorId });
              setRingChoice(null);
              setExplicit(quick.port);
              focusCatalog();
            } : undefined}
            onParent={selectedCharm && parent && parentProduct?.startsWith('connector-01-jump-ring-')
              ? () => { selectInstance(parent.parentInstance); focusRow(parent.parentInstance); } : undefined} />
          <CompositionSummary catalog={catalog} design={design} rows={rows} pricing={derived.pricing}
            selectedId={selected?.id ?? null} onSelect={selectInstance} onOrder={trigger => void openOrder(trigger)} />
        </div>
      </div>
    </main>
    <StudioNotice notice={state.notice} persistenceNotice={bannerShown ? null : session.notice} copy={copy.studio.notice}
      onDismiss={() => session.notice ? controller.dismissNotice() : dispatch({ type: 'DISMISS_NOTICE' })} />
    <OrderSummaryDialog open={orderOpen} designState={design} catalog={catalog} displayName={session.displayName}
      pngSource={{ kind: 'studio', capture: () => scene.current?.capturePreview({ useDefaultView: true }) ?? null }}
      returnFocusTo={orderTrigger} onClose={() => setOrderOpen(false)} />
  </div>;
}
