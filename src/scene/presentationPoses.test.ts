import { chainAssemblyFixture } from '../test/chainAssemblyFixture';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { buildValidatedContext } from '../domain/catalogProjection';
import { requiresBridge } from '../domain/semanticGraph';
import { attachComponent, swapChain } from '../domain/semanticCommands';
import type { CommandResult, SemanticDesignState } from '../domain/semanticState';
import { resolveTransforms } from './resolveTransforms';
import { anchorPosition, presentationPoses } from './presentationPoses';

const starter = chainAssemblyFixture();

const { catalog } = buildValidatedContext(
  JSON.parse(readFileSync('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json','utf8')),
  { verifiedFiles: 59, totalBytes: 7280703 });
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
  ['chain-01-metal-extender-50mm',85,209,14],
  ['chain-01-metal-extender-70mm',85,175,19],
  ['chain-02-plastic-oval',20,65,8],
  ['chain-01-metal-extender-4link',85,209,4],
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
      const result = attachComponent(state,catalog,{ parentInstanceId: 'instance-chain',
        parentAnchorId: link.id, productId: charm.id, createInstanceId: () => 'direct' });
      if (requiresBridge(catalog.productById[targetProductId],link,charm)) {
        expect(result).toMatchObject({ok:false,reasonCode:'WP2-RULE-NOT-ALLOWED'});
        continue;
      }
      const direct = display(next(result));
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
    expect(anchorPosition(ring,[0,.022,0]).distanceTo(port)).toBeLessThan(.016);
    expect(up.clone().applyQuaternion(new Quaternion().fromArray(ring.rotation)).y).toBeCloseTo(Math.SQRT1_2,8);
    expect(up.clone().applyQuaternion(new Quaternion().fromArray(charm.rotation)).y).toBeGreaterThanOrEqual(.96);
    expect(new Vector3(0,0,1).applyQuaternion(new Quaternion().fromArray(charm.rotation)).z).toBeGreaterThanOrEqual(.80);
    const outer = anchorPosition(ring,[0,-.022,0]);
    expect(anchorPosition(charm,[0,.038,0]).distanceTo(outer)).toBeLessThan(.016);
  }
});

it('seats each vertical charm below the bottom ring using its own bail', () => {
  for (const product of catalog.products.filter(p => p.role === 'charm')) for (const {colorId} of product.allowedColors) {
    const frames = display(next(attachComponent(starter,catalog,{ parentInstanceId: 'instance-connector-bottom',
      parentAnchorId: 'outer', productId: product.id, colorId, createInstanceId: () => 'charm' })));
    const charm = frames.get('charm')!;
    const orientation = new Quaternion().fromArray(charm.rotation);
    const point = anchorPosition(charm,product.anchors[0].position);
    const seat = product.series ? anchorPosition(frames.get('instance-connector-bottom')!, [0, -.026, 0])
      : new Vector3(0,-.97336929,0);
    expect(point.distanceTo(seat)).toBeLessThan(1e-8);
    expect(up.clone().applyQuaternion(orientation).y).toBeGreaterThanOrEqual(.96);
    expect(new Vector3(0,0,1).applyQuaternion(orientation).z).toBeGreaterThanOrEqual(.80);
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
  expect(new Quaternion().fromArray(child.rotation).angleTo(yaw(130))).toBeLessThan(1e-6);
  expect(anchorPosition(child,[0,.113101005,0]).distanceTo(anchorPosition(parent,[0,-.016,0]))).toBeLessThan(1e-9);
});

it('decays side-branch tilt over a ring, both chain types, an end ring and a charm', () => {
  let state = starter;
  let parentInstanceId = 'instance-chain';
  const steps = [
    ['connector-01-jump-ring-10mm','link-19'],
    ['chain-01-metal-extender-4link','outer'],
    ['chain-02-plastic-oval','bottom-end'],
    ['connector-01-jump-ring-6mm','bottom-end'],
    ['charm-03-mini-star','outer'],
  ];
  for (const [index,[productId,parentAnchorId]] of steps.entries()) {
    const id = 'branch-' + index;
    state = next(attachComponent(state,catalog,{productId,parentInstanceId,parentAnchorId,createInstanceId:() => id}));
    parentInstanceId = id;
  }
  const poses = display(state);
  const radial = new Vector3();
  for (const [index,angle] of [45,25,14,7,3].entries()) {
    const rotation = new Quaternion().fromArray(poses.get('branch-' + index)!.rotation);
    const localUp = up.clone().applyQuaternion(rotation);
    expect(localUp.angleTo(up)*180/Math.PI).toBeCloseTo(angle,7);
    const azimuth = localUp.clone().setY(0).normalize();
    if (index === 0) radial.copy(azimuth);
    else expect(azimuth.dot(radial)).toBeCloseTo(1,8);
  }
});

it('settles at world vertical on the sixth and subsequent side-branch steps', () => {
  let state = starter;
  let parentInstanceId = 'instance-chain';
  for (let step = 1; step <= 7; step++) {
    const id = 'ring-' + step;
    state = next(attachComponent(state,catalog,{
      productId:'connector-01-jump-ring-10mm',parentInstanceId,
      parentAnchorId:step === 1 ? 'link-19' : 'outer',createInstanceId:() => id,
    }));
    parentInstanceId = id;
  }
  const poses = display(state);
  for (const step of [6,7]) {
    const axis = up.clone().applyQuaternion(new Quaternion().fromArray(poses.get('ring-' + step)!.rotation));
    expect(axis.distanceTo(up)).toBeLessThan(1e-9);
  }
});
