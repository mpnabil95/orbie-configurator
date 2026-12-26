import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DefaultLoadingManager } from 'three';
import type { ModelAsset, ModelAssets } from '../application/catalogPorts';
import { catalogBody } from '../test/catalogApi';
import { createModelOverrides } from './modelOverrides';

const PATH = 'assets/glb/Charm_03.glb';
const bundled = catalogBody().data.assets as ModelAssets;
const bytes = new Uint8Array([103, 108, 84, 70, 1, 2, 3]);
const sha256 = createHash('sha256').update(bytes).digest('hex');
const changed = (patch: Partial<ModelAsset> = {}): ModelAssets =>
  ({ ...bundled, [PATH]: { url: 'http://files.test/new.glb', sha256, byteSize: bytes.length, ...patch } });

let created = 0;
beforeEach(() => {
  created = 0;
  vi.useFakeTimers();
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:test/${++created}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  DefaultLoadingManager.setURLModifier(undefined as never);
});

function setup(respond: () => Response = () => new Response(bytes)) {
  const send = vi.fn(async () => respond());
  let resolve = (url: string) => url;
  const install = vi.fn(async (modifier: (url: string) => string) => { resolve = modifier; });
  const models = createModelOverrides({ baseUrl: '/', fetch: send as unknown as typeof fetch, install });
  return { send, install, models, url: (path: string) => resolve(`/${path}`) };
}

it('downloads nothing and leaves three.js alone when every model is the bundled one', async () => {
  const { send, install, models } = setup();
  expect((await models.prepare(bundled)).key).toBe('');
  expect(send).not.toHaveBeenCalled();
  expect(install).not.toHaveBeenCalled();
});

it('serves a verified model under its old path only after activation', async () => {
  const { send, models, url } = setup();
  const prepared = await models.prepare(changed());
  expect(prepared.key).toContain(sha256);
  expect(send).toHaveBeenCalledWith('http://files.test/new.glb', expect.objectContaining({ credentials: 'omit' }));
  expect(url(PATH)).toBe(`/${PATH}`);
  prepared.activate();
  expect(url(PATH)).toBe('blob:test/1');
  expect(url('assets/glb/Base_01.glb')).toBe('/assets/glb/Base_01.glb');
  await models.prepare(changed());
  expect(send).toHaveBeenCalledTimes(1);
});

it('is asked by the loading manager that GLTFLoader uses', async () => {
  const models = createModelOverrides({ baseUrl: '/', fetch: (async () => new Response(bytes)) as unknown as typeof fetch });
  (await models.prepare(changed())).activate();
  expect(DefaultLoadingManager.resolveURL(`/${PATH}`)).toBe('blob:test/1');
  expect(DefaultLoadingManager.resolveURL('blob:http://app.test/texture')).toBe('blob:http://app.test/texture');
});

it.each<[string, Partial<ModelAsset>, (() => Response)?]>([
  ['a wrong hash', { sha256: 'a'.repeat(64) }],
  ['a wrong size', { byteSize: 5 }],
  ['no address', { url: null }],
  ['a failed download', {}, () => new Response(null, { status: 404 })],
])('keeps the bundled model for %s', async (_, patch, respond) => {
  const { models, url } = setup(respond);
  const prepared = await models.prepare(changed(patch));
  expect(prepared.key).toBe('');
  prepared.activate();
  expect(url(PATH)).toBe(`/${PATH}`);
  expect(created).toBe(0);
  expect(console.warn).toHaveBeenCalledTimes(1);
});

it('replaces the other models when one fails', async () => {
  const { models, url } = setup();
  const other = 'assets/glb/Base_01.glb';
  (await models.prepare({ ...changed(), [other]: { url: null, sha256: 'b'.repeat(64), byteSize: 9 } })).activate();
  expect(url(PATH)).toBe('blob:test/1');
  expect(url(other)).toBe(`/${other}`);
});

it('retries a failed download later, not on every check', async () => {
  let ok = false;
  const { send, models } = setup(() => ok ? new Response(bytes) : new Response(null, { status: 500 }));
  await models.prepare(changed());
  await models.prepare(changed());
  expect(send).toHaveBeenCalledTimes(1);
  ok = true;
  vi.advanceTimersByTime(120_000);
  expect((await models.prepare(changed())).key).toContain(sha256);
});

it('releases a file once it is no longer used', async () => {
  const { models, url } = setup();
  (await models.prepare(changed())).activate();
  (await models.prepare(bundled)).activate();
  expect(url(PATH)).toBe(`/${PATH}`);
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  vi.advanceTimersByTime(60_000);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test/1');
});


it('activates a verified repackaged letter and rejects a byte-verified change to its rig', async () => {
  const path = 'assets/glb/lichera/letters/Charm_04_Lichera_W.glb';
  const control = new Uint8Array(readFileSync('public/' + path));
  const raw = new DataView(control.buffer);
  const length = raw.getUint32(12, true);
  const json = new TextDecoder().decode(control.slice(20, 20 + length));
  const changedFile = (replacement: string, pattern: string) => {
    const output = control.slice();
    const edited = json.replace(pattern, replacement);
    expect(edited).not.toBe(json);
    output.set(new TextEncoder().encode(edited), 20);
    return output;
  };
  const compatible = changedFile('Asset_W_02_Root', 'Asset_W_01_Root');
  const incompatible = changedFile('letter_bad!', 'letter_back');
  const send = vi.fn(async (url: string) => new Response(
    url.startsWith('/sub/') ? control : url.endsWith('compatible.glb') && !url.endsWith('incompatible.glb')
      ? compatible : incompatible,
  ));
  let resolve = (url: string) => url;
  const models = createModelOverrides({
    baseUrl: '/sub/', fetch: send as unknown as typeof fetch,
    install: async modifier => { resolve = modifier; },
  });
  const assets = (name: string, content: Uint8Array) => ({ [path]: {
    url: 'https://files.test/' + name + '.glb', byteSize: content.length,
    sha256: createHash('sha256').update(content).digest('hex'),
  } });
  const accepted = await models.prepare(assets('compatible', compatible));
  expect(accepted.key).not.toBe('');
  accepted.activate();
  expect(resolve('/sub/' + path)).toBe('blob:test/1');
  const rejected = await models.prepare(assets('incompatible', incompatible));
  expect(rejected.key).toBe('');
  rejected.activate();
  expect(resolve('/sub/' + path)).toBe('/sub/' + path);
});
