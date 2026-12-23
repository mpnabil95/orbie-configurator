import { commitDesign, createDesignHistory, historyShortcut, reconcileSelection, redoDesign, undoDesign } from './designHistory';
import { canBeBase, LARGE_RING, requiresResinSiblingBridge, SMALL_RING } from '../domain/semanticGraph';
import { useEffect, useRef, useState } from 'react';
import type { ValidatedReferenceContext } from '../domain/controlledData';
import type { CommandResult } from '../domain/semanticState';
import { attachComponent, removeComponent, setInstanceColor, swapBase, swapChain } from '../domain/semanticCommands';
import { listAvailableAnchors } from '../domain/occupancy';
import { calculateSimulatedPricing } from '../domain/simulatedPricing';
import id from '../ui/i18n/id';
import en from '../ui/i18n/en';
import { previewBackgrounds, SceneAdapter, type SceneAdapterHandle } from '../scene/SceneAdapter';

export default function Wp4Preview({ context }: { context: ValidatedReferenceContext }) {
  const { catalog } = context;
  const [history, setHistory] = useState(() => createDesignHistory(context.starter));
  const design = history.present;
  const [background, setBackground] = useState<keyof typeof previewBackgrounds>('Dark');
  const [pan, setPan] = useState(false);
  const [allDots, setAllDots] = useState(false);
  const [selected, select] = useState<string | null>('instance-base');
  const [port, setPort] = useState<{ instanceId: string; anchorId: string } | null>(null);
  const [targetId, target] = useState<string>(LARGE_RING);
  const [bridge, setBridge] = useState('');
  const [variant, setVariant] = useState('');
  const [english, setEnglish] = useState(false);
  const targetProduct = catalog.productById[targetId];
  const canBridge = targetProduct.role === 'charm' || targetProduct.role === 'chain';
  const colorId = variant || targetProduct.defaultColorId;
  const ports = listAvailableAnchors(design, catalog, targetId, undefined, colorId);
  function allowsBridge(size: string) {
    return !port || listAvailableAnchors(design,catalog,targetId,size || undefined,colorId).some(anchor =>
      anchor.instanceId === port.instanceId && anchor.anchorId === port.anchorId && anchor.canAutoBridge);
  }
  const selectedBridge = allowsBridge(bridge) ? bridge : '';
  const visible = ports.filter(p =>
    (p.canAttachDirectly || canBridge) &&
    (allDots || p.instanceId === (selected ?? 'instance-base')));
  const active = visible.find(p => p.instanceId === port?.instanceId && p.anchorId === port.anchorId);
  const host = design.instances.find(instance => instance.id === active?.instanceId);
  const resinSiblingBridge = active && host &&
    requiresResinSiblingBridge(design,host.id,host.productId,active.anchorId,targetId);
  const pricing = calculateSimulatedPricing(design, catalog);
  const [message, report] = useState('');
  const [png, setPng] = useState<string | null>(null);
  const view = useRef<SceneAdapterHandle>(null);
  const sequence = useRef(0);
  const instance = design.instances.find(i => i.id === selected);
  const product = instance && catalog.productById[instance.productId];

  function navigate(action: typeof undoDesign) {
    const next = action(history);
    if (next === history) return;
    const selection = reconcileSelection(next.present, selected, port, listAvailableAnchors(next.present,catalog,targetId,undefined,colorId));
    setHistory(next);
    select(selection.selected);
    setPort(selection.port);
    report('');
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      const action = historyShortcut(event, event.target instanceof HTMLElement ? event.target : null);
      if (!action || event.defaultPrevented || event.isComposing) return;
      event.preventDefault();
      navigate(action);
    }
    window.addEventListener('keydown',keydown);
    return () => window.removeEventListener('keydown',keydown);
  });

  function commit(result: CommandResult) {
    if (!result.ok) return report(result.reasonCode);
    setPort(null);
    setHistory(commitDesign(history,result));
    select(result.nextState.instances.some(i => i.id === result.affectedInstanceId) ? result.affectedInstanceId : null);
    report('');
  }

  function attach(bridgeWithConnector: boolean) {
    if (!active) return;
    commit(attachComponent(design, catalog, {
      productId: targetId, parentInstanceId: active.instanceId, parentAnchorId: active.anchorId,
      bridgeWithConnector, bridgeProductId: selectedBridge || undefined,
      colorId, createInstanceId: () => 'preview-' + ++sequence.current,
    }));
  }

  const branch = design.attachments.some(e => e.parentInstance === selected);
  function remove() {
    if (!selected || (branch && !window.confirm('Remove ' + selected + ' and all of its descendants?'))) return;
    commit(removeComponent(design, catalog, { instanceId: selected, cascadeSubtree: branch }));
  }

  return <main style={{ padding: 20, maxWidth: 1300, margin: 'auto' }}>
    <strong>ORBIÉ · WP-4 engineering preview</strong>
    <p>Digital reference only · {catalog.coordinateSystem.anchorCalibrationStatus}</p>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <strong>{pricing.ok && 'Simulated Rp ' + pricing.totalIdr.toLocaleString('id-ID')}</strong>
      <select aria-label="Component to attach" value={targetId} onChange={event => { setPort(null); setVariant(''); target(event.target.value); }}>
        {catalog.selectableCards.filter(p => p.role !== 'base').map(p =>
          <option key={p.id} value={p.id}>{p.nameEn}</option>)}
      </select>
      {targetProduct.variantPaths && <label>Design <select value={variant || targetProduct.defaultColorId}
        onChange={event => setVariant(event.target.value)}>
        {targetProduct.allowedColors.map(c => <option key={c.colorId} value={c.colorId}>{c.labelEn}</option>)}
      </select></label>}
      {canBridge && <label>Bridge <select value={selectedBridge} onChange={event => setBridge(event.target.value)}>
        <option value="">Auto</option><option value={LARGE_RING} disabled={!allowsBridge(LARGE_RING)}>10 mm</option><option value={SMALL_RING} disabled={!allowsBridge(SMALL_RING)}>6 mm</option>
      </select></label>}
      <label>Dots <select value={allDots ? 'all' : 'selected'} onChange={e => setAllDots(e.target.value === 'all')}>
        <option value="selected">Selected component dots</option><option value="all">All dots</option>
      </select></label>
      <label>Anchor <select value={active ? visible.indexOf(active) : -1} onChange={e => {
        const choice = visible[Number(e.target.value)];
        setPort(choice ?? null);
        if (choice) select(choice.instanceId);
      }}>
        <option value={-1}>Select a blue dot</option>
        {visible.map((p,i) => <option key={i} value={i}>{p.instanceId} / {p.anchorId}</option>)}
      </select></label>
      <button disabled={!active?.canAttachDirectly} onClick={() => attach(false)}>Attach</button>
      {canBridge &&
        <button disabled={!active?.canAutoBridge} onClick={() => attach(true)}>Attach with Jump Ring</button>}
      {resinSiblingBridge && <p role="status" lang={english ? 'en' : 'id'}>{(english ? en : id).studio.preview.resinSiblingBridge}</p>}
    </div>
    <div style={{ height: '60vh', marginBlock: 12, background: previewBackgrounds[background], borderRadius: 12 }}>
      <SceneAdapter ref={view} catalog={catalog} designState={design} background={background}
        cameraInteractionMode={pan ? 'pan' : 'orbit'} availableAnchors={visible} selectedAnchor={active}
        onSelectAnchor={(instanceId, anchorId) => { setPort({ instanceId, anchorId }); select(instanceId); }}
        selectedInstanceId={selected} onSelectInstance={id => { setPort(null); select(id); }} />
    </div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <select aria-label="Instance" value={selected ?? ''} onChange={e => { setPort(null); select(e.target.value || null); }}>
        <option value="">Select instance</option>
        {design.instances.map(i => <option key={i.id} value={i.id}>{i.id} · {i.colorId}</option>)}
      </select>
      {product && instance && <select aria-label="Color" value={instance.colorId}
        onChange={e => commit(setInstanceColor(design, catalog, {
          instanceId: instance.id, targetColorId: e.target.value,
        }))}>
        {product.allowedColors.map(c => <option key={c.colorId} value={c.colorId}>{product.variantPaths ? c.labelEn : c.colorId}</option>)}
      </select>}
      {instance && (instance.id === 'instance-base' || product?.role === 'chain') &&
        catalog.selectableCards.filter(p => (instance.id === 'instance-base' ? canBeBase(p) : p.role === 'chain') && p.id !== instance.productId).map(p =>
          <button key={p.id} onClick={() => commit(instance.id === 'instance-base'
            ? swapBase(design, catalog, { targetProductId: p.id })
            : swapChain(design, catalog, { targetProductId: p.id, instanceId: instance.id }))}>Swap to {p.nameEn}</button>)}
      {instance && instance.id !== 'instance-base' &&
        <button onClick={remove}>{branch ? 'Remove branch…' : 'Remove leaf'}</button>}
      <button disabled={!history.past.length} onClick={() => navigate(undoDesign)}>Undo</button>
      <button disabled={!history.future.length} onClick={() => navigate(redoDesign)}>Redo</button>
      <button style={{ fontWeight: pan ? 400 : 700 }} aria-pressed={!pan} onClick={() => setPan(false)}>Orbit</button>
      <button style={{ fontWeight: pan ? 700 : 400 }} aria-pressed={pan} onClick={() => setPan(true)}>Pan / Drag View</button>
      <label>Background <select value={background} onChange={e => setBackground(e.target.value as keyof typeof previewBackgrounds)}>
        {Object.keys(previewBackgrounds).map(name => <option key={name}>{name}</option>)}
      </select></label>
      <button onClick={() => view.current?.resetView()}>Reset view</button>
      <button onClick={() => report(JSON.stringify(view.current?.getRendererInfo() ?? 'Unavailable'))}>Renderer info</button>
      <button onClick={() => {
        const image = view.current?.capturePreview() ?? null;
        setPng(image);
        report(image ? 'Captured' : 'Capture unavailable');
      }}>Capture PNG</button>
    </div>
    {product?.variantPaths && <p lang={english ? 'en' : 'id'}>
      {english ? 'If you place an order, you can request a different resin color in the order notes.'
        : 'Jika Anda memesan, tuliskan permintaan warna resin lain di catatan pesanan.'}
    </p>}
    {(product?.variantPaths || resinSiblingBridge) && <button type="button" onClick={() => setEnglish(!english)}>
      {english ? 'Bahasa Indonesia' : 'English'}
    </button>}
    <p role="status">{message}</p>
    {png && <img alt="Captured viewport" src={png} style={{ maxWidth: 300 }} />}
  </main>;
}
