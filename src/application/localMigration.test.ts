import { expect, it, vi } from 'vitest';
import { createCloudServices } from '../data/cloudServices';
import type { DesignRepository, RepoResult, SlotId, SlotRead } from '../persistence/designRepository';
import { SLOT_IDS } from '../persistence/designRepository';
import { createFakeCloudApi } from '../test/fakeCloudApi';
import { wp5Context } from '../test/wp5Reference';
import { createLocalMigration } from './localMigration';

async function setup(filled: readonly SlotId[], damaged: Partial<Record<SlotId, 'corrupt' | 'incompatible'>> = {}) {
  const rows = new Map<SlotId, SlotRead>();
  const put = (slotId: SlotId, revisionToken = `revision-${slotId}`, payload: unknown = wp5Context.starter) => rows.set(slotId, {
    kind: 'occupied', payload,
    metadata: { slotId, displayName: `Lokal ${slotId}`, thumbnail: null, lastSavedAt: new Date(0).toISOString(), revisionToken },
  });
  for (const id of filled) put(id);
  for (const [id, kind] of Object.entries(damaged)) {
    const slotId = Number(id) as SlotId;
    if (kind === 'corrupt') rows.set(slotId, { kind: 'corrupt', slotId, revisionToken: 'x' });
    else put(slotId, 'old', { ...wp5Context.starter, catalogVersion: '1.0.0' });
  }
  const local = {
    list: vi.fn(async () => ({ ok: true, value: SLOT_IDS.map(slotId => rows.get(slotId) ?? { kind: 'empty', slotId }) })),
    delete: vi.fn(async ({ slotId, expectedRevision }): Promise<RepoResult<void>> => {
      const row = rows.get(slotId);
      if (row?.kind !== 'occupied' || row.metadata.revisionToken !== expectedRevision) return { ok: false, code: 'conflict' };
      rows.delete(slotId);
      return { ok: true, value: undefined };
    }),
  } as unknown as DesignRepository;
  const api = createFakeCloudApi();
  const browser = api.browser();
  const cloud = createCloudServices({ VITE_API_BASE_URL: 'http://api.test' }, { fetch: browser.fetch, cookies: browser.cookies, hostname: '' })!;
  await cloud.signInWithGoogle('sari');
  const onImported = vi.fn();
  const migration = createLocalMigration(wp5Context, local, cloud, onImported);
  const results = () => Object.fromEntries(migration.getSnapshot().rows.map(row => [row.slotId, row.result]));
  return { api, browser, local, rows, put, migration, onImported, results, state: migration.getSnapshot };
}

it('offers itself only when a usable local design exists', async () => {
  const none = await setup([]);
  await none.migration.offer();
  expect(none.state().phase).toBe('closed');
  const damaged = await setup([], { 1: 'corrupt', 2: 'incompatible' });
  await damaged.migration.offer();
  expect(damaged.state().phase).toBe('closed');
  const some = await setup([1, 4], { 2: 'corrupt', 3: 'incompatible' });
  await some.migration.offer();
  expect(some.state()).toMatchObject({ phase: 'offer', skipped: 2, count: 2 });
  expect(some.api.designs.size).toBe(0);
});

it('changes nothing when the user keeps the designs in the browser', async () => {
  const { api, migration, local, rows, state } = await setup([1, 2]);
  await migration.offer();
  migration.close();
  expect(state()).toMatchObject({ phase: 'closed', count: 2 });
  expect(rows.size).toBe(2);
  expect(local.delete).not.toHaveBeenCalled();
  expect(api.designs.size).toBe(0);
});

it('deletes exactly the slots the server confirmed', async () => {
  const { api, browser, migration, rows, results, onImported, state } = await setup([1, 2, 3, 4, 5]);
  browser.controls.rejectSlots = [2, 5];
  await migration.offer();
  await migration.run();
  expect(results()).toEqual({ 1: 'moved', 2: 'rejected', 3: 'moved', 4: 'moved', 5: 'rejected' });
  expect([...rows.keys()]).toEqual([2, 5]);
  expect([...api.designs.values()].map(row => row.displayName)).toEqual(['Lokal 1', 'Lokal 3', 'Lokal 4']);
  expect(state()).toMatchObject({ phase: 'done', count: 2 });
  expect(onImported).toHaveBeenCalledTimes(3);
});

it('deletes nothing when the answer is lost, and a retry creates no duplicates', async () => {
  const { api, browser, migration, rows, results, onImported } = await setup([1, 2]);
  browser.controls.drop = { method: 'POST', when: 'after' };
  await migration.offer();
  await migration.run();
  expect(results()).toEqual({ 1: 'failed', 2: 'failed' });
  expect(migration.getSnapshot().error).toBe('network');
  expect(rows.size).toBe(2);
  expect(api.designs.size).toBe(2);

  browser.controls.drop = null;
  await migration.run();
  expect(results()).toEqual({ 1: 'moved', 2: 'moved' });
  expect(rows.size).toBe(0);
  expect(api.designs.size).toBe(2);
  // The cloud copy may have been edited since, so an open draft must not be linked to it.
  expect(onImported).not.toHaveBeenCalled();
});

it('keeps a slot that another tab saved during the import', async () => {
  const { browser, migration, put, rows, results } = await setup([1, 2]);
  browser.controls.onImport = () => { put(1, 'newer'); };
  await migration.offer();
  await migration.run();
  expect(results()).toEqual({ 1: 'changed', 2: 'moved' });
  expect(rows.get(1)).toMatchObject({ metadata: { revisionToken: 'newer' } });
});

it('says so when a confirmed slot cannot be deleted', async () => {
  const { migration, local, rows, results } = await setup([1]);
  vi.mocked(local.delete).mockResolvedValueOnce({ ok: false, code: 'storage-error' });
  await migration.offer();
  await migration.run();
  expect(results()).toEqual({ 1: 'kept' });
  expect(rows.size).toBe(1);
});

it('sends what is stored now, not what the dialog saw', async () => {
  const { api, migration, put, rows } = await setup([1]);
  await migration.offer();
  put(1, 'revision-new');
  await migration.run();
  expect([...api.designs.values()][0].importKey).toBe('revision-new');
  expect(rows.size).toBe(0);
});

it('stops without deleting when the session has ended', async () => {
  const { api, migration, rows, state } = await setup([1]);
  await migration.offer();
  api.endAllSessions();
  await migration.run();
  expect(state()).toMatchObject({ phase: 'done', error: 'unauthenticated' });
  expect(rows.size).toBe(1);
});
