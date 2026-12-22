import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { buildValidatedContext } from '../domain/catalogProjection';
import { attachComponent, swapChain } from '../domain/semanticCommands';
import type { CommandResult, SemanticDesignState } from '../domain/semanticState';
import { resolveTransforms } from './resolveTransforms';
import { anchorPosition, presentationPoses } from './presentationPoses';

const { starter, catalog } = buildValidatedContext(
  JSON.parse(readFileSync('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json','utf8')),
  { verifiedFiles: 11, totalBytes: 2834832 });
function next(result: CommandResult) {
  if (!result.ok) throw Error(result.message);
  return result.nextState;
}
function display(state: SemanticDesignState) {
  const rest = resolveTransforms(state,catalog);
  if (!rest.ok) throw Error('Invalid rest pose');
  const frames = presentationPoses(state,catalog,rest.byInstanceId);
  expect(frames).not.toHaveProperty('set');
  return frames;
}
const up = new Vector3(0,1,0);
const yaw = (degrees: number) => new Quaternion().setFromAxisAngle(up, degrees * Math.PI / 180);

it.each([
  ['chain-01-metal-extender-50mm',85,164,14],
  ['chain-01-metal-extender-70mm',85,130,19],
  ['chain-02-plastic-oval',20,65,8],
] as const)('calibrates both ends and every side port of %s', (targetProductId,chainYaw,ringYaw,count) => {
  const state = next(swapChain(starter,catalog,{ targetProductId }));
  const frames = display(state);
  for (const [id,angle] of [['instance-connector-top',65],['instance-chain',chainYaw],
    ['instance-connector-bottom',ringYaw]] as const) {
    expect(new Quaternion().fromArray(frames.get(id)!.rotation).angleTo(yaw(angle))).toBeLessThan(1e-6);
  }
  const links = catalog.productById[targetProductId].anchors.filter(a => a.anchorRole === 'decorative-slot');
  expect(links).toHaveLength(count);
  for (const link of links) {
    for (const charm of catalog.products.filter(p => p.role === 'charm')) {
      const direct = display(next(attachComponent(state,catalog,{ parentInstanceId: 'instance-chain',
        parentAnchorId: link.id, productId: charm.id, createInstanceId: () => 'direct' })));
      const bail = anchorPosition(direct.get('direct')!,charm.anchors[0].position);
      const distance = bail.distanceTo(anchorPosition(frames.get('instance-chain')!,link.position));
      expect(distance).toBeGreaterThan(.001);
      expect(distance).toBeLessThan(.041);
    }
    const bridged = next(attachComponent(state,catalog,{ parentInstanceId: 'instance-chain', parentAnchorId: link.id,
      productId: 'charm-03-mini-star', bridgeWithConnector: true, createInstanceId: ids => 'p' + ids.length }));
    const poses = display(bridged);
    const ring = poses.get('p4')!;
    const charm = poses.get('p5')!;
    const port = anchorPosition(poses.get('instance-chain')!,link.position);
    expect(anchorPosition(ring,[0,.028,0]).distanceTo(port)).toBeLessThan(.024);
    for (const [frame,angle] of [[ring,count === 8 ? 35 : 55],[charm,count === 8 ? 15 : 55]] as const) {
      const axis = up.clone().applyQuaternion(new Quaternion().fromArray(frame.rotation));
      const target = frame === ring ? yaw(chainYaw) : new Quaternion().fromArray(ring.rotation).multiply(yaw(120));
      expect(axis.angleTo(up.clone().applyQuaternion(target))).toBeCloseTo(angle * Math.PI / 180,6);
    }
    const outer = anchorPosition(ring,[0,-.028,0]);
    expect(anchorPosition(charm,[0,.038,0]).distanceTo(outer)).toBeLessThan(.016);
  }
});

it('seats each vertical charm below the bottom ring using its own bail', () => {
  for (const product of catalog.products.filter(p => p.role === 'charm')) {
    const frames = display(next(attachComponent(starter,catalog,{ parentInstanceId: 'instance-connector-bottom',
      parentAnchorId: 'outer', productId: product.id, createInstanceId: () => 'charm' })));
    const charm = frames.get('charm')!;
    const point = anchorPosition(charm,product.anchors[0].position);
    expect(point.distanceTo(new Vector3(0,-.97913329,0))).toBeLessThan(1e-8);
    expect(up.clone().applyQuaternion(new Quaternion().fromArray(charm.rotation)).angleTo(up)).toBeCloseTo(0);
  }
});

it('inherits a nested chain joint once through the lower connector', () => {
  const nested = next(attachComponent(starter,catalog,{
    parentInstanceId:'instance-connector-bottom',parentAnchorId:'outer',
    productId:'chain-02-plastic-oval',createInstanceId:()=>'nested',
  }));
  const frames = display(nested);
  const child = frames.get('nested')!;
  const parent = frames.get('instance-connector-bottom')!;
  expect(new Quaternion().fromArray(child.rotation).angleTo(yaw(85))).toBeLessThan(1e-6);
  expect(anchorPosition(child,[0,.113101005,0]).distanceTo(anchorPosition(parent,[0,-.028,0]))).toBeLessThan(1e-9);
});
