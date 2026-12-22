import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildCatalogProjection } from '../domain/catalogProjection';
import { attachComponent, swapBase, swapChain } from '../domain/semanticCommands';
import type { CommandResult, SemanticDesignState } from '../domain/semanticState';
import { createAssetProvider } from './assetProvider';
import { resolveTransforms, type WorldTransform } from './resolveTransforms';
import { presentationPoses } from './presentationPoses';
import { surface, crosses } from './triangleAudit.testSupport';

const manifest = JSON.parse(readFileSync('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json','utf8'));
const catalog = buildCatalogProjection(manifest);
function next(result: CommandResult) {
  if (!result.ok) throw Error(result.message);
  return result.nextState;
}
function display(state: SemanticDesignState) {
  const result = resolveTransforms(state,catalog);
  if (!result.ok) throw Error('Invalid rest pose');
  return presentationPoses(state,catalog,result.byInstanceId);
}
function matrix(frame: WorldTransform) {
  return new Matrix4().compose(new Vector3().fromArray(frame.position),
    new Quaternion().fromArray(frame.rotation),new Vector3(1,1,1));
}

it('audits 9 complete assemblies and 41 slots × 3 direct and bridged charms', async () => {
  const loader = new GLTFLoader();
  const spy = vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(async url =>
    loader.parseAsync(new Uint8Array(readFileSync(url)).buffer,''));
  const provider = createAssetProvider(catalog,'public/');
  await provider.preload();
  spy.mockRestore();
  const leases = new Map(catalog.products.map(p => [p.id,provider.acquire(p.id,p.defaultColorId)]));
  try {
    const byRole = (role: string) => catalog.products.filter(p => p.role === role);
    const ring = surface(leases.get('connector-01-jump-ring')!.object);
    expect(crosses(ring,ring,new Matrix4().makeTranslation(.001,0,0))).toBe(true);
    const pieces = byRole('charm').map(p => surface(leases.get(p.id)!.object));
    let assemblies = 0, cases = 0;
    for (const chain of byRole('chain')) {
      const state = next(swapChain(manifest.initialSavedDesignV3,catalog,{targetProductId:chain.id}));
      const links = leases.get(chain.id)!.linksById!;
      const parts = [...links.values()].map(group => surface(group));
      for (const base of byRole('base')) {
        const frames = display(next(swapBase(state,catalog,{targetProductId:base.id})));
        const world = (id: string) => matrix(frames.get('instance-'+id)!);
        const objects = [
          {mesh:surface(leases.get(base.id)!.object), frame:world('base')},
          {mesh:ring, frame:world('connector-top')},
          ...parts.map(mesh => ({mesh,frame:world('chain')})),
          {mesh:ring, frame:world('connector-bottom')},
        ];
        objects.forEach(({mesh,frame},i) => {
          for (const other of objects.slice(i+1)) {
            expect(crosses(mesh,other.mesh,frame.clone().invert().multiply(other.frame)),base.id+' '+chain.id).toBe(false);
          }
        });
        assemblies++;
      }
      const frames = display(state);
      const inverse = (id: string) => matrix(frames.get('instance-'+id)!).invert();
      const chainInverse = inverse('chain');
      const ends = [inverse('connector-top'),inverse('connector-bottom')];
      for (const link of chain.chainLinks!.links) for (const slot of link.slotAnchorIds) {
        for (const [index,charm] of byRole('charm').entries()) for (const bridge of [false,true]) {
          const attached = next(attachComponent(state,catalog,{parentInstanceId:'instance-chain',
            parentAnchorId:slot,productId:charm.id,bridgeWithConnector:bridge,createInstanceId:ids=>'side'+ids.length}));
          const poses = display(attached);
          const label = [chain.id,slot,charm.id,bridge].join(' ');
          const check = (piece: typeof ring, pose: Matrix4) => {
            const local = chainInverse.clone().multiply(pose);
            expect(parts.some(part => crosses(part,piece,local)),label+' link').toBe(false);
            expect(ends.some(end => crosses(ring,piece,end.clone().multiply(pose))),label+' end').toBe(false);
          };
          const bail = matrix(poses.get(bridge?'side5':'side4')!);
          check(pieces[index],bail);
          if (bridge) {
            const connector = matrix(poses.get('side4')!);
            check(ring,connector);
            expect(crosses(ring,pieces[index],connector.invert().multiply(bail)),label+' bail').toBe(false);
          }
          cases++;
        }
      }
    }
    expect([assemblies,cases]).toEqual([9,246]);
  } finally {
    leases.forEach(lease => lease.release());
    provider.dispose();
  }
}, 30000);
