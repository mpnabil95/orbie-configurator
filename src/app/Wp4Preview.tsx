import { useRef, useState } from 'react';
import type { ValidatedReferenceContext } from '../domain/controlledData';
import type { CommandResult } from '../domain/semanticState';
import { attachComponent, removeComponent, setInstanceColor, swapBase, swapChain } from '../domain/semanticCommands';
import { listAvailableAnchors } from '../domain/occupancy';
import { calculateSimulatedPricing } from '../domain/simulatedPricing';
import { SceneAdapter, type SceneAdapterHandle } from '../scene/SceneAdapter';

export default function Wp4Preview({ context }: { context: ValidatedReferenceContext }) {
  const { catalog } = context;
  const [design, setDesign] = useState(context.starter);
  const [selected, select] = useState<string | null>(null);
  const [port, setPort] = useState<{ instanceId: string; anchorId: string } | null>(null);
  const [targetId, target] = useState('connector-01-jump-ring');
  const ports = listAvailableAnchors(design, catalog, targetId);
  const active = ports.find(p => p.instanceId === port?.instanceId && p.anchorId === port.anchorId);
  const pricing = calculateSimulatedPricing(design, catalog);
  const [message, report] = useState('');
  const [png, setPng] = useState<string | null>(null);
  const view = useRef<SceneAdapterHandle>(null);
  const sequence = useRef(0);
  const instance = design.instances.find(i => i.id === selected);
  const product = instance && catalog.productById[instance.productId];

  function commit(result: CommandResult) {
    if (!result.ok) return report(result.reasonCode);
    setPort(null);
    setDesign(result.nextState);
    select(result.nextState.instances.some(i => i.id === result.affectedInstanceId) ? result.affectedInstanceId : null);
    report('');
  }

  function attach(bridgeWithConnector: boolean) {
    if (!active) return;
    commit(attachComponent(design, catalog, {
      productId: targetId, parentInstanceId: active.instanceId, parentAnchorId: active.anchorId,
      bridgeWithConnector, createInstanceId: () => 'preview-' + ++sequence.current,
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
      <select aria-label="Component to attach" value={targetId} onChange={event => target(event.target.value)}>
        {catalog.selectableCards.filter(p => p.role !== 'base').map(p =>
          <option key={p.id} value={p.id}>{p.nameEn}</option>)}
      </select>
      <span>{active ? active.instanceId + ' / ' + active.anchorId : 'Select a blue dot'}</span>
      <button disabled={!active?.canAttachDirectly} onClick={() => attach(false)}>Attach</button>
      {catalog.productById[targetId].role === 'charm' &&
        <button disabled={!active?.canAutoBridge} onClick={() => attach(true)}>+ Charm with Jump Ring</button>}
    </div>
    <div style={{ height: '60vh', marginBlock: 12, background: '#eeeaf2', borderRadius: 12 }}>
      <SceneAdapter ref={view} catalog={catalog} designState={design}
        availableAnchors={ports} selectedAnchor={active}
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
        {product.allowedColors.map(c => <option key={c.colorId}>{c.colorId}</option>)}
      </select>}
      {instance && (product?.role === 'base' || product?.role === 'chain') &&
        catalog.selectableCards.filter(p => p.role === product.role && p.id !== instance.productId).map(p =>
          <button key={p.id} onClick={() => commit(p.role === 'base'
            ? swapBase(design, catalog, { targetProductId: p.id })
            : swapChain(design, catalog, { targetProductId: p.id, instanceId: instance.id }))}>Swap to {p.nameEn}</button>)}
      {instance && instance.id !== 'instance-base' &&
        <button onClick={remove}>{branch ? 'Remove branch…' : 'Remove leaf'}</button>}
      <button onClick={() => view.current?.resetView()}>Reset view</button>
      <button onClick={() => report(JSON.stringify(view.current?.getRendererInfo() ?? 'Unavailable'))}>Renderer info</button>
      <button onClick={() => {
        const image = view.current?.capturePreview() ?? null;
        setPng(image);
        report(image ? 'Captured' : 'Capture unavailable');
      }}>Capture PNG</button>
    </div>
    <p role="status">{message}</p>
    {png && <img alt="Captured viewport" src={png} style={{ maxWidth: 300 }} />}
  </main>;
}
