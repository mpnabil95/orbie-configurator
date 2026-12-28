import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { buildCatalogProjection } from '../../domain/catalogProjection';
import { attachComponent, swapChain } from '../../domain/semanticCommands';
import type { CommandResult, SemanticDesignState } from '../../domain/semanticState';
import { chainAssemblyFixture } from '../../test/chainAssemblyFixture';
import { presentationPoses } from '../presentationPoses';
import { resolveTransforms } from '../resolveTransforms';
import { assembleChain } from '../chainAssembly';
import { Group } from 'three';
import { buildTopology, pairKey, type BodySpec, type Topology } from './physicsTopology';

const manifest = JSON.parse(readFileSync('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json', 'utf8'));
const catalog = buildCatalogProjection(manifest);

function next(result: CommandResult) {
  if (!result.ok) throw Error(result.message);
  return result.nextState;
}
function build(state: SemanticDesignState) {
  const rest = resolveTransforms(state, catalog);
  if (!rest.ok) throw Error('Invalid rest pose');
  const poses = presentationPoses(state, catalog, rest.byInstanceId);
  return { poses, topology: buildTopology(state, catalog, poses) };
}
const world = (body: BodySpec, local: readonly number[]) =>
  new Vector3().fromArray(local).applyQuaternion(new Quaternion().fromArray(body.rotation))
    .add(new Vector3().fromArray(body.position));

function expectClosedTree({ bodies, joints }: Topology) {
  const byKey = new Map(bodies.map(body => [body.key, body]));
  expect(byKey.size).toBe(bodies.length);
  expect(joints).toHaveLength(bodies.length - 1);
  expect(new Set(joints.map(joint => joint.childKey)).size).toBe(joints.length);
  expect(bodies.filter(body => body.kinematic).map(body => body.instanceId)).toEqual(['instance-base']);
  for (const joint of joints) {
    const parent = byKey.get(joint.parentKey)!;
    const child = byKey.get(joint.childKey)!;
    expect(world(parent, joint.parentAnchor).distanceTo(world(child, joint.childAnchor))).toBeLessThan(1e-6);
    const rotation = new Quaternion().fromArray(parent.rotation).multiply(new Quaternion().fromArray(joint.restRotation));
    expect(rotation.angleTo(new Quaternion().fromArray(child.rotation))).toBeLessThan(1e-6);
  }
}

it.each([
  ['chain-01-metal-extender-50mm', 14],
  ['chain-01-metal-extender-70mm', 19],
  ['chain-01-metal-extender-4link', 4],
  ['chain-02-plastic-oval', 4],
])('gives %s one body per link and joins neighbours', (productId, count) => {
  let state = chainAssemblyFixture();
  if (state.instances.find(i => i.id === 'instance-chain')!.productId !== productId) {
    state = next(swapChain(state, catalog, { targetProductId: productId }));
  }
  const { topology } = build(state);
  expectClosedTree(topology);
  const links = topology.bodies.filter(body => body.instanceId === 'instance-chain');
  expect(links).toHaveLength(count);
  for (let i = 1; i < count; i++) {
    expect(topology.joints).toContainEqual(expect.objectContaining({ parentKey: links[i - 1].key, childKey: links[i].key }));
    expect(topology.ignoredPairs.has(pairKey(links[i - 1].key, links[i].key))).toBe(true);
    if (i > 1) expect(topology.ignoredPairs.has(pairKey(links[i - 2].key, links[i].key))).toBe(true);
    if (i > 2) expect(topology.ignoredPairs.has(pairKey(links[i - 3].key, links[i].key))).toBe(false);
  }
  const below = topology.joints.find(joint => joint.childKey === 'instance-connector-bottom')!;
  expect(below.parentKey).toBe(links[count - 1].key);
});

it('places link bodies exactly where assembleChain draws them', () => {
  const state = chainAssemblyFixture();
  const { poses, topology } = build(state);
  const spec = catalog.productById['chain-01-metal-extender-70mm'].chainLinks!;
  const { object, linksById } = assembleChain(new Group(), spec);
  object.position.fromArray(poses.get('instance-chain')!.position);
  object.quaternion.fromArray(poses.get('instance-chain')!.rotation);
  object.updateMatrixWorld(true);
  for (const [linkId, link] of linksById) {
    const body = topology.bodies.find(value => value.key === 'instance-chain/' + linkId)!;
    expect(link.getWorldPosition(new Vector3()).multiplyScalar(10).distanceTo(new Vector3().fromArray(body.position))).toBeLessThan(1e-6);
    expect(link.getWorldQuaternion(new Quaternion()).angleTo(new Quaternion().fromArray(body.rotation))).toBeLessThan(1e-6);
  }
});

it('hangs a side attachment from the link that owns its slot', () => {
  const state = next(attachComponent(chainAssemblyFixture(), catalog, {
    parentInstanceId: 'instance-chain', parentAnchorId: 'link-07', productId: 'charm-03-mini-star',
    bridgeWithConnector: true, createInstanceId: (() => { let n = 0; return () => 'added-' + n++; })(),
  }));
  const ringId = state.attachments.find(edge => edge.parentAnchor === 'link-07')!.childInstance;
  const { topology } = build(state);
  expectClosedTree(topology);
  expect(topology.joints.find(joint => joint.childKey === ringId)!.parentKey).toBe('instance-chain/link-07');
});

it('keeps the starter hub and both ring outputs in one tree', () => {
  const { topology } = build(manifest.initialSavedDesignV3);
  expectClosedTree(topology);
  expect(topology.joints.filter(joint => joint.parentKey === 'instance-connector-top')).toHaveLength(2);
});
