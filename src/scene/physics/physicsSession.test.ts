import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Group, Quaternion, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildCatalogProjection } from '../../domain/catalogProjection';
import { listAvailableAnchors } from '../../domain/occupancy';
import { attachComponent } from '../../domain/semanticCommands';
import type { SemanticDesignState } from '../../domain/semanticState';
import { chainAssemblyFixture } from '../../test/chainAssemblyFixture';
import { createAssetProvider, type AssetProvider } from '../assetProvider';
import { presentationPoses } from '../presentationPoses';
import { resolveTransforms } from '../resolveTransforms';
import { createPhysicsSession, type PhysicsSession, type ScenePart } from './physicsSession';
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
const start = (state: SemanticDesignState, extra: { reducedMotion?: boolean; anchorId?: string | null } = {}) => {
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

function run(session: PhysicsSession, frames: number) {
  let gap = 0;
  for (let frame = 0; frame < frames; frame++) {
    expect(session.step(1 / 60)).toBe(true);
    gap = Math.max(gap, session.measure().maxGapMm);
  }
  return gap;
}
/** World pose of a group, or of each link of a chain. */
function poseOf(part: ScenePart) {
  return (part.linksById ? [...part.linksById.values()] : [part.group]).map(object => ({
    position: object.getWorldPosition(new Vector3()), rotation: object.getWorldQuaternion(new Quaternion()),
  }));
}
const drift = (a: ReturnType<typeof poseOf>, b: ReturnType<typeof poseOf>) =>
  Math.max(...a.map((pose, index) => Math.max(pose.position.distanceTo(b[index].position),
    pose.rotation.angleTo(b[index].rotation))));

describe('held part', () => {
  const cases = [['starter', () => starter], ['chain with a letter', withLetter],
    ['32-instance stress case', () => grow(starter)]] as const;

  it.each(cases)('every part of %s can be held from the start', (name, make) => {
    const state = make();
    let worst = 0;
    let lowestDrop = Infinity;
    for (const { id } of state.instances) {
      const { parts, session } = start(state, { anchorId: id });
      const part = parts.find(value => value.id === id)!;
      const base = parts.find(value => value.id === 'instance-base')!;
      const held = poseOf(part);
      const from = base.group.getWorldPosition(new Vector3()).y;
      run(session, 360);
      expect(drift(held, poseOf(part)), id).toBeLessThan(1e-4);
      worst = Math.max(worst, session.measure().maxGapMm);
      // Scene units: .2 is 20 mm.
      if (id !== 'instance-base') {
        lowestDrop = Math.min(lowestDrop, from - base.group.getWorldPosition(new Vector3()).y);
      }
      session.stop();
    }
    console.info(name, { settledGapMm: +worst.toFixed(3), smallestBaseDropMm: +(lowestDrop * 100).toFixed(1) });
    expect(worst).toBeLessThan(1);
    expect(lowestDrop).toBeGreaterThan(.2);
  }, 240_000);

  it.each(cases)('survives 40 random changes of hold in %s', (name, make) => {
    const state = make();
    const { session } = start(state);
    let seed = 7;
    let peak = 0;
    for (let change = 0; change < 40; change++) {
      seed = (seed * 48271) % 2147483647;
      session.setAnchor(state.instances[seed % state.instances.length].id);
      peak = Math.max(peak, run(session, 45));
    }
    run(session, 300);
    const settled = session.measure().maxGapMm;
    console.info(name, { peakGapMm: +peak.toFixed(3), settledGapMm: +settled.toFixed(3) });
    session.stop();
    expect(peak).toBeLessThan(5);
    expect(settled).toBeLessThan(1);
  }, 120_000);

  it('holds the new part exactly where it was, then restores the edit pose', () => {
    const state = withLetter();
    const { root, parts, session } = start(state);
    const before = snapshot(root);
    const chain = parts.find(part => part.id === 'instance-chain')!;
    const edit = poseOf(chain);
    session.shake();
    run(session, 30);
    // A whole step, so the written pose is the simulated one rather than an interpolation.
    session.step(1 / 120);
    session.setAnchor('instance-charm-starter');
    session.setAnchor('instance-chain');
    session.step(1 / 120);
    const held = poseOf(chain);
    run(session, 90);
    expect(drift(held, poseOf(chain))).toBeLessThan(1e-4);
    expect(drift(edit, held)).toBeGreaterThan(1e-3);
    session.setAnchor('instance-base');
    run(session, 30);
    session.stop();
    session.setAnchor('instance-chain');
    expect(snapshot(root)).toEqual(before);
  });

  it('pulls a held part within reach and lets it return', () => {
    const state = withLetter();
    const letter = state.instances.find(i => i.productId === 'charm-lichera-letter-a')!.id;
    const { parts, session } = start(state, { anchorId: letter });
    const group = parts.find(part => part.id === letter)!.group;
    run(session, 60);
    const from = group.getWorldPosition(new Vector3());
    session.grab(letter, undefined, from);
    session.dragTo(from.clone().add(new Vector3(5, 0, 0)));
    run(session, 90);
    // Reach is 8 physics units, or .8 in the scene.
    expect(group.getWorldPosition(new Vector3()).distanceTo(from)).toBeCloseTo(.8, 3);
    session.release();
    run(session, 90);
    expect(group.getWorldPosition(new Vector3()).distanceTo(from)).toBeLessThan(1e-4);
    session.stop();
  });

  it('falls back to the base and ignores a repeated hold', () => {
    const state = withLetter();
    let moves = 0;
    const built = scene(state);
    const session = createPhysicsSession(rapier, { state, catalog, poses: built.poses, parts: built.parts,
      anchorId: 'gone', onAnchorMove: () => moves++ });
    const base = built.parts.find(part => part.id === 'instance-base')!;
    const rest = poseOf(base);
    run(session, 60);
    session.setAnchor(null);
    session.setAnchor('unknown');
    session.setAnchor('instance-base');
    expect(moves).toBe(0);
    expect(drift(rest, poseOf(base))).toBeLessThan(1e-4);
    session.setAnchor('instance-chain');
    session.setAnchor('instance-chain');
    expect(moves).toBe(1);
    session.setAnchor(null);
    expect(moves).toBe(2);
    session.stop();
  });
});

it('forgets a failed load so the next attempt can succeed', async () => {
  vi.resetModules();
  const { loadRapier: fresh } = await import('./rapierLoader');
  await expect(fresh(() => Promise.reject(new Error('offline')))).rejects.toThrow('offline');
  await expect(fresh(() => Promise.resolve(rapier))).resolves.toBe(rapier);
});
