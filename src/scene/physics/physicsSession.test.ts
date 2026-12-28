import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Group, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildCatalogProjection } from '../../domain/catalogProjection';
import { listAvailableAnchors } from '../../domain/occupancy';
import { attachComponent } from '../../domain/semanticCommands';
import type { SemanticDesignState } from '../../domain/semanticState';
import { chainAssemblyFixture } from '../../test/chainAssemblyFixture';
import { createAssetProvider, type AssetProvider } from '../assetProvider';
import { presentationPoses } from '../presentationPoses';
import { resolveTransforms } from '../resolveTransforms';
import { createPhysicsSession, type ScenePart } from './physicsSession';
import { loadRapier, type Rapier } from './rapierLoader';

const manifest = JSON.parse(readFileSync('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json', 'utf8'));
const catalog = buildCatalogProjection(manifest);
const templates = new Map<string, Group>();
let rapier: Rapier;
let provider: AssetProvider;

beforeAll(async () => {
  vi.stubGlobal('self', globalThis);
  vi.stubGlobal('createImageBitmap', async (blob: Blob) => {
    const header = new DataView(await blob.arrayBuffer());
    return { width: header.getUint32(16), height: header.getUint32(20) };
  });
  const loader = new GLTFLoader();
  const parse = (path: string) => loader.parseAsync(new Uint8Array(readFileSync(path)).buffer, '');
  const spy = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(url => parse(url));
  provider = createAssetProvider(catalog, 'public/');
  await provider.prepare(catalog.products.filter(p => !p.series)
    .map(p => ({ productId: p.id, colorId: p.defaultColorId })));
  spy.mockRestore();
  for (const product of catalog.products.filter(p => p.series)) {
    const { scene } = await parse('public/' + product.glbPath);
    scene.scale.setScalar(10);
    templates.set(product.id, new Group().add(scene));
  }
  rapier = await loadRapier();
});
afterAll(() => vi.unstubAllGlobals());

function scene(state: SemanticDesignState) {
  const rest = resolveTransforms(state, catalog);
  if (!rest.ok) throw Error('Invalid rest pose');
  const poses = presentationPoses(state, catalog, rest.byInstanceId);
  const root = new Group();
  const parts: ScenePart[] = state.instances.map(({ id, productId }) => {
    const product = catalog.productById[productId];
    const group = new Group();
    let linksById: ReadonlyMap<string, Object3D> | undefined;
    if (product.series) group.add(templates.get(productId)!.clone(true));
    else {
      const lease = provider.acquire(productId, product.defaultColorId);
      group.add(lease.object);
      linksById = lease.linksById;
    }
    group.position.fromArray(poses.get(id)!.position);
    group.quaternion.fromArray(poses.get(id)!.rotation);
    root.add(group);
    return { id, group, linksById };
  });
  return { root, parts, poses };
}
const start = (state: SemanticDesignState, extra: { reducedMotion?: boolean } = {}) => {
  const built = scene(state);
  return { ...built, session: createPhysicsSession(rapier, { state, catalog, poses: built.poses, parts: built.parts, ...extra }) };
};
function snapshot(root: Object3D) {
  const values: number[] = [];
  root.traverse(node => values.push(...node.position.toArray(), ...node.quaternion.toArray()));
  return values;
}

let serial = 0;
function attach(state: SemanticDesignState, parentInstanceId: string, parentAnchorId: string, productId: string) {
  for (const bridgeWithConnector of [false, true]) {
    const result = attachComponent(state, catalog, {
      parentInstanceId, parentAnchorId, productId, bridgeWithConnector, createInstanceId: () => 'added-' + serial++,
    });
    if (result.ok) return result.nextState;
  }
  return undefined;
}
function withLetter() {
  return attach(chainAssemblyFixture(), 'instance-chain', 'link-10', 'charm-lichera-letter-a')!;
}
function grow(state: SemanticDesignState) {
  const products = ['charm-lichera-letter-w', 'connector-03-split-ring', 'chain-01-metal-extender-70mm',
    'charm-01-double-starburst', 'chain-02-plastic-oval', 'charm-lichera-letter-a'];
  let turn = 0;
  for (let tries = 0; tries < 200 && state.instances.length < 31; tries++) {
    const ports = listAvailableAnchors(state, catalog);
    if (!ports.length) break;
    const port = ports[(tries * 7) % ports.length];
    const next = attach(state, port.instanceId, port.anchorId, products[turn % products.length]);
    turn++;
    if (next) state = next;
  }
  return state;
}

const starter = manifest.initialSavedDesignV3 as SemanticDesignState;

describe('physics session', () => {
  // The crowded tree keeps jostling slowly where parts rest on each other.
  it.each([
    ['starter', () => starter, 5],
    ['19-link chain with a resin letter', withLetter, 5],
    ['32-instance stress case', () => grow(starter), 12],
  ])('keeps %s stable at rest and under shake', (name, make, restingSpeed) => {
    const state = make();
    const { session } = start(state);
    let shakeGap = 0;
    session.shake();
    for (let frame = 0; frame < 120; frame++) {
      expect(session.step(1 / 60)).toBe(true);
      shakeGap = Math.max(shakeGap, session.measure().maxGapMm);
    }
    const began = performance.now();
    for (let frame = 0; frame < 600; frame++) expect(session.step(1 / 60)).toBe(true);
    const perFrame = (performance.now() - began) / 600;
    const settled = session.measure();
    console.info(name, { instances: state.instances.length, shakeGapMm: +shakeGap.toFixed(3),
      settledGapMm: +settled.maxGapMm.toFixed(3), speedMmPerSecond: +settled.maxSpeedMmPerSecond.toFixed(2),
      msPerFrame: +perFrame.toFixed(3) });
    session.stop();
    expect(shakeGap).toBeLessThan(1.5);
    expect(settled.maxGapMm).toBeLessThan(.5);
    expect(settled.maxSpeedMmPerSecond).toBeLessThan(restingSpeed);
  }, 60_000);

  it('restores every transform exactly, including chain links, and frees once', () => {
    const state = withLetter();
    const { root, session } = start(state);
    const before = snapshot(root);
    session.shake();
    for (let frame = 0; frame < 30; frame++) session.step(1 / 60);
    expect(snapshot(root)).not.toEqual(before);
    session.stop();
    session.stop();
    expect(snapshot(root)).toEqual(before);
    expect(session.step(1 / 60)).toBe(false);
  });

  it('pulls a grabbed letter without tearing the chain', () => {
    const state = withLetter();
    const letter = state.instances.find(i => i.productId === 'charm-lichera-letter-a')!.id;
    const { parts, session } = start(state);
    const group = parts.find(part => part.id === letter)!.group;
    for (let frame = 0; frame < 120; frame++) session.step(1 / 60);
    const from = group.position.clone();
    const to = from.clone().add(new Vector3(.3, 0, 0));
    session.grab(letter, undefined, from);
    session.dragTo(to);
    let gap = 0;
    for (let frame = 0; frame < 120; frame++) {
      session.step(1 / 60);
      gap = Math.max(gap, session.measure().maxGapMm);
    }
    console.info('drag', { movedMm: +(group.position.x - from.x).toFixed(3) * 100, gapMm: +gap.toFixed(3) });
    expect(group.position.x - from.x).toBeGreaterThan(.05);
    expect(gap).toBeLessThan(1.5);
    session.release();
    session.stop();
  });

  it('lets separate charms bump into each other', () => {
    let state = attach(chainAssemblyFixture(), 'instance-chain', 'link-02', 'charm-lichera-letter-a')!;
    state = attach(state, 'instance-chain', 'link-18', 'charm-lichera-letter-w')!;
    const id = (letter: string) => state.instances.find(i => i.productId === 'charm-lichera-letter-' + letter)!.id;
    const { parts, session } = start(state);
    for (let frame = 0; frame < 180; frame++) session.step(1 / 60);
    const [a, w] = ['a', 'w'].map(letter => parts.find(part => part.id === id(letter))!.group.position);
    const pair = [id('a'), id('w')].sort().join('|');
    expect(session.touching().has(pair)).toBe(false);
    session.grab(id('w'), undefined, w.clone());
    // Aim past the other letter so the pull keeps pressing into it.
    session.dragTo(a.clone().multiplyScalar(2).sub(w));
    let bumped = false;
    for (let frame = 0; frame < 180 && !bumped; frame++) {
      session.step(1 / 60);
      bumped = session.touching().has(pair);
    }
    expect(bumped).toBe(true);
    session.stop();
  });

  it('clamps a long stall to four steps', () => {
    const { parts, session } = start(starter);
    session.step(30);
    const charm = parts.find(part => part.id === 'instance-charm-starter')!.group;
    const after = charm.position.clone();
    session.stop();
    expect(after.distanceTo(charm.position)).toBeLessThan(.02);
  });
});

it('forgets a failed load so the next attempt can succeed', async () => {
  vi.resetModules();
  const { loadRapier: fresh } = await import('./rapierLoader');
  await expect(fresh(() => Promise.reject(new Error('offline')))).rejects.toThrow('offline');
  await expect(fresh(() => Promise.resolve(rapier))).resolves.toBe(rapier);
});
