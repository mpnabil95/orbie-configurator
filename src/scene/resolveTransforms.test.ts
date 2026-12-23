import { chainAssemblyFixture } from '../test/chainAssemblyFixture';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { buildValidatedContext } from '../domain/catalogProjection';
import type { Manifest } from '../domain/controlledData';
import { attachComponent, swapBase, swapChain } from '../domain/semanticCommands';
import type { CommandResult, SemanticDesignState } from '../domain/semanticState';
import { resolveTransforms } from './resolveTransforms';

const starter = chainAssemblyFixture();

const manifest: Manifest = JSON.parse(readFileSync('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json','utf8'));
const { catalog } = buildValidatedContext(manifest, { verifiedFiles: 19, totalBytes: 3814171 });
const products = (role: string) => catalog.products.filter(p => p.role === role);
function next(result: CommandResult) {
  if (!result.ok) throw Error(result.message);
  return result.nextState;
}
function add(state: SemanticDesignState) {
  const latest = state.instances.at(-1);
  const onStarter = latest?.id === 'instance-connector-bottom';
  return next(attachComponent(state, catalog, {
    parentInstanceId: onStarter ? 'instance-connector-bottom' : 'instance-chain',
    parentAnchorId: onStarter ? 'outer' : 'link-01',
    productId: products('charm')[0].id,
    ...(onStarter ? {} : { bridgeWithConnector: true }),
    createInstanceId: ids => 'charm-' + ids.length,
  }));
}
function resolve(state: SemanticDesignState, source = catalog) {
  const result = resolveTransforms(state, source);
  if (!result.ok) throw Error(JSON.stringify(result.diagnostics));
  return result.byInstanceId;
}
function close(values: readonly number[], expected: readonly number[]) {
  expect(values.length).toBe(expected.length);
  values.forEach((v,i) => expect(Math.abs(v - expected[i])).toBeLessThan(1e-9));
}

it('WP4-SC-06 restricts the resolver to pure domain imports', () => {
  const source = readFileSync('src/scene/resolveTransforms.ts', 'utf8');
  expect(source).not.toMatch(/react|three|fetch\(|localStorage|sessionStorage|indexedDB|document\.|window\.|crypto\.|node:|XMLHttpRequest|WebSocket|require\(|import\s*\(/i);
  expect(source.match(/^import .*$/gm)?.every(line =>
    /from '\.\.\/domain\/(controlledData|semanticState|semanticGraph)';$/.test(line))).toBe(true);
});

it('WP4-TR-01 starter 4/3/0', () => {
  expect(starter.attachments).toHaveLength(3);
  const poses = resolve(starter);
  expect([...poses.keys()]).toEqual(['instance-base','instance-connector-top','instance-chain','instance-connector-bottom']);
  close([...poses.values()].map(p => p.position[1]), [0,-.202764,-.584883186555,-.953640331555]);
});

describe('WP4-TR-02 fixture world Y', () => {
  it.each([0,1,2])('base %i across all chains', base => {
    const b = next(swapBase(starter,catalog,{ targetProductId: products('base')[base].id }));
    const ring = [-.127709,-.123930,-.202764][base];
    for (const [i,chain] of products('chain').entries()) {
      const state = next(swapChain(b,catalog,{ targetProductId: chain.id }));
      const poses = resolve(state);
      const y = ring - .035507041555 - [.246612145,.346612145,.113101005,.0778620245825][i];
      close(poses.get('instance-connector-top')!.position,[0,ring,0]);
      const offset = new Vector3(-.0205,0,0).applyQuaternion(axis('Y',base === 2 ? 65 : 45));
      close(poses.get('instance-chain')!.position,[offset.x,y,offset.z]);
      close(poses.get('instance-connector-bottom')!.position,[offset.x,y - [.246757145,.346757145,.113136005,.0780070245825][i] - .022,offset.z]);
      const angle = (base === 2 ? 65 : 45) + (i === 2 ? -45 : 20);
      close(poses.get('instance-chain')!.rotation,axis('Y',angle).toArray());
    }
  });
  it.each([[0,14],[1,19],[2,8]])('last slot chain %i', (chain,count) => {
    const bare = next(swapChain(starter,catalog,{ targetProductId: products('chain')[chain].id }));
    const slot = products('chain')[chain].anchors.at(-2)!;
    expect(slot.id).toBe(chain === 2 ? 'link-04-right' : 'link-' + count);
    const productId = 'connector-01-jump-ring-10mm';
    const state = next(attachComponent(bare, catalog, {
      parentInstanceId: 'instance-chain', parentAnchorId: slot.id, productId,
      createInstanceId: () => 'last-slot-ring',
    }));
    const poses = resolve(state);
    const output = new Vector3().fromArray(slot.position).applyQuaternion(axis('Y',chain === 2 ? 20 : 85));
    output.add(new Vector3().fromArray(poses.get('instance-chain')!.position));
    const ring = poses.get('last-slot-ring')!;
    const inner = catalog.productById[productId].anchors.find(anchor => anchor.id === 'inner')!;
    close(new Vector3().fromArray(inner.position).applyQuaternion(new Quaternion().fromArray(ring.rotation))
      .add(new Vector3().fromArray(ring.position)).toArray(),output.toArray());
  });
});

function axis(axis: string, degrees: number) {
  return new Quaternion().setFromAxisAngle(new Vector3().setComponent('XYZ'.indexOf(axis),1), degrees*Math.PI/180);
}
it.each([
  { name: 'A', parent: axis('Z',30), a: axis('X',20), b: axis('Y',-15), offset: axis('Z',10),
    q: [.147225763308,.156486066547,.355241242407,.909747407409],
    p: [.466060004683,-.292368394936,.086683633820], anchor: [.396243556530,-.262057713659,.21] },
  { name: 'B', parent: axis('Y',-45), a: axis('Z',25), b: axis('X',35), offset: axis('Y',12),
    q: [-.356497384248,-.326853986202,.041324045924,.874281653677],
    p: [.530959711087,-.434106832743,.382640352936], anchor: [.461421356237,-.32,.326568542495] },
])('WP4-TR-03 TEST-ONLY $name', ({parent,a,b,offset,q,p,anchor}) => {
  const source = structuredClone(catalog);
  const state = structuredClone(add(starter));
  Object.assign(state.instances[3], { productId: 'connector-01-jump-ring-6mm' });
  const local = (index: number, id: string) =>
    source.productById[state.instances[index].productId].anchors.find(v => v.id === id)!;
  // Isolate the original synthetic joint frame from the calibrated fixture.
  Object.assign(local(0,'lower-eye'), { position: [0,-.182,0], rotation: [0,0,0,1] });
  Object.assign(local(2,'top-end'), { rotation: [0,0,0,1] });
  Object.assign(local(1,'inner'), { position: [0,.028,0] });
  Object.assign(local(1,'outer'), { position: [.32,-.20,.27], rotation: parent.toArray() });
  Object.assign(local(2,'top-end'), { position: [0,0,0] });
  Object.assign(local(2,'bottom-end'), { position: [.14,.09,-.06], rotation: a.toArray() });
  for (const port of ['inner', 'outer']) {
    Object.assign(local(3,port), { position: [0,0,0], rotation: [0,0,0,1] });
  }
  Object.assign(local(4,'top-bail'), { position: [-.05,.11,.08], rotation: b.toArray() });
  Object.assign(state.attachments[3], { rotationOffset: offset.toArray() });
  const poses = resolve(state,source);
  const child = poses.get('charm-4')!;
  close(child.position,p);
  close(child.rotation.map(v => child.rotation[3] < 0 ? -v : v),q);
  for (const [index,id] of [[2,'bottom-end'],[4,'top-bail']] as const) {
    const pose = poses.get(state.instances[index].id)!;
    close(new Vector3().fromArray(local(index,id).position).applyQuaternion(new Quaternion().fromArray(pose.rotation))
      .add(new Vector3().fromArray(pose.position)).toArray(),anchor);
  }
});

it('WP4-TR-04 normalizes fresh tuples, preserves mutable inputs and produces stable immutable output', () => {
  const state = structuredClone(add(add(starter)));
  const source = structuredClone(catalog);
  Object.assign(state.attachments[3], { rotationOffset: [0,0,0,1.0000005] });
  Object.assign(source.products[2].anchors[0], { rotation: [0,0,0,.9999995] });
  const before = structuredClone({ state,source });
  const poses = resolve(state,source);
  expect({ state,source }).toEqual(before);
  expect(Object.isFrozen(poses)).toBe(true);
  expect(poses).not.toHaveProperty('set');
  poses.forEach(p => {
    expect(Object.isFrozen(p.position) && Object.isFrozen(p.rotation)).toBe(true);
    expect(Math.hypot(...p.rotation)).toBeCloseTo(1,12);
  });
  expect([...resolve({ ...state, instances: [...state.instances].reverse(), attachments: [...state.attachments].reverse() },source)])
    .toEqual([...poses]);
});

it.each([
  { productId: 'unknown' }, { parentInstance: 'missing' }, { childInstance: 'missing' },
  { parentAnchor: 'missing' }, { childAnchor: 'missing' }, { childInstance: 'instance-base' },
  { rotationOffset: [0,0,0,0] }, { rotationOffset: [0,0,0,1.01] }, { rotationOffset: [0,NaN,0,1] },
])('WP4-TR-05 rejects %j', change => {
  const state = structuredClone(add(starter));
  Object.assign('productId' in change ? state.instances[4] : state.attachments[3], change);
  expect(resolveTransforms(state,catalog)).toEqual({ ok:false, diagnostics: expect.any(Array) });
});
it('WP4-TR-05 rejects orphan, duplicate, identity mismatch and bad anchor data', () => {
  const state = add(starter);
  for (const bad of [{ ...state, attachments: starter.attachments }, { ...state, instances: [...state.instances,state.instances[4]] },
    { ...state, catalogVersion:'invalid' }]) expect(resolveTransforms(bad,catalog).ok).toBe(false);
  for (const bad of [{ position: [Infinity,0,0] }, { rotation: [0,0,0,0] }]) {
    const source = structuredClone(catalog);
    Object.assign(source.products[2].anchors[0],bad);
    expect(resolveTransforms(state,source).ok).toBe(false);
  }
});
