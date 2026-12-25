import { expect, it, vi } from 'vitest';
import { createCloudServices } from '../data/cloudServices';
import { SLOT_IDS, type DesignRepository, type SaveDraft, type SlotId, type SlotRead } from '../persistence/designRepository';
import { createFakeCloudApi } from '../test/fakeCloudApi';
import { wp5Context } from '../test/wp5Reference';
import { createStudioPersistenceController, type SaveOptions } from './studioPersistenceController';

const options: SaveOptions = {
  defaultNames: { 1: 'Slot 1', 2: 'Slot 2', 3: 'Slot 3', 4: 'Slot 4', 5: 'Slot 5' },
  fallbackName: 'Tanpa nama', capture: async () => null,
};

function localRepository() {
  const rows = new Map<SlotId, Extract<SlotRead, { kind: 'occupied' }>>();
  let revision = 0;
  const unused = async () => { throw new Error('not used'); };
  const row = (slotId: SlotId): SlotRead => rows.get(slotId) ?? { kind: 'empty', slotId };
  const repository: DesignRepository = {
    list: async () => ({ ok: true, value: SLOT_IDS.map(row) }),
    read: async slotId => ({ ok: true, value: row(slotId) }),
    saveNew: async (draft: SaveDraft) => {
      const slotId = SLOT_IDS.find(id => !rows.has(id))!;
      const metadata = { slotId, displayName: draft.displayName, thumbnail: null, lastSavedAt: new Date(0).toISOString(), revisionToken: `local-${++revision}` };
      rows.set(slotId, { kind: 'occupied', metadata, payload: draft.payload });
      return { ok: true, value: metadata };
    },
    update: unused, replace: unused, delete: unused,
  };
  return repository;
}

async function setup() {
  const api = createFakeCloudApi();
  const browser = api.browser();
  const tab = async () => {
    const cloud = createCloudServices({ VITE_API_BASE_URL: 'http://api.test' }, { fetch: browser.fetch, cookies: browser.cookies, hostname: '' })!;
    const controller = createStudioPersistenceController(wp5Context, cloud.repository);
    return { cloud, controller, state: controller.getSnapshot };
  };
  const a = await tab();
  await a.cloud.signInWithGoogle('sari');
  a.controller.editName('Asli');
  await a.controller.save('new', options);
  const b = await tab();
  await b.controller.refresh();
  const [design] = api.designs.values();
  await b.controller.open({ slotId: design.id, expectedRevision: design.revisionToken });
  return { api, browser, design, a, b };
}

it('asks instead of overwriting when another tab saved first', async () => {
  const { api, a, b, design } = await setup();
  a.controller.editName('Dari A');
  await a.controller.save('update', options);
  const saved = structuredClone(design);
  b.controller.editName('Dari B');
  await b.controller.save('update', options);

  expect(b.state().dialog).toMatchObject({ kind: 'conflict', lastSavedAt: saved.lastSavedAt });
  expect(b.state()).toMatchObject({ displayName: 'Dari B', isDirty: true, linkedSlotId: design.id });
  expect(design).toEqual(saved);
  expect(api.designs.size).toBe(1);

  b.controller.cancel();
  await b.controller.save('update', options);
  expect(b.state().dialog?.kind).toBe('conflict');
  expect(design).toEqual(saved);
});

it('loads the cloud version on request', async () => {
  const { a, b, design } = await setup();
  a.controller.editName('Dari A');
  await a.controller.save('update', options);
  b.controller.editName('Dari B');
  await b.controller.save('update', options);
  expect(await b.controller.resolveConflict('load', options)).toBe(true);
  expect(b.state()).toMatchObject({ displayName: 'Dari A', isDirty: false, linkedRevisionToken: design.revisionToken, dialog: null });
});

it('saves the draft next to the cloud version on request', async () => {
  const { api, a, b, design } = await setup();
  a.controller.editName('Dari A');
  await a.controller.save('update', options);
  b.controller.editName('Dari B');
  await b.controller.save('update', options);
  await b.controller.resolveConflict('save-new', options);
  expect([...api.designs.values()].map(row => row.displayName)).toEqual(['Dari A', 'Dari B']);
  expect(b.state()).toMatchObject({ isDirty: false, notice: 'saved' });
  expect(b.state().linkedSlotId).not.toBe(design.id);
});

it('does not load a version that changed again while the dialog was open', async () => {
  const { a, b, design } = await setup();
  a.controller.editName('Dari A');
  await a.controller.save('update', options);
  b.controller.editName('Dari B');
  await b.controller.save('update', options);
  a.controller.editName('Dari A lagi');
  await a.controller.save('update', options);
  expect(await b.controller.resolveConflict('load', options)).toBe(false);
  expect(b.state()).toMatchObject({ displayName: 'Dari B', notice: 'cloud-changed' });
  expect(design.displayName).toBe('Dari A lagi');
});

it('recognises its own save when only the answer was lost', async () => {
  const { browser, a, design } = await setup();
  a.controller.editName('Dari A');
  browser.controls.drop = { method: 'PUT', when: 'after' };
  await a.controller.save('update', options);
  expect(a.state()).toMatchObject({ notice: 'network', isDirty: true });
  browser.controls.drop = null;
  await a.controller.save('update', options);
  expect(a.state()).toMatchObject({ dialog: null, notice: 'saved', isDirty: false, linkedRevisionToken: design.revisionToken });
});

it('only announces a newer version on refresh and still conflicts on save', async () => {
  const { a, b, design } = await setup();
  const seen = design.revisionToken;
  a.controller.editName('Dari A');
  await a.controller.save('update', options);
  await b.controller.refresh();
  expect(b.state()).toMatchObject({ notice: 'cloud-changed', linkedSlotId: design.id, linkedRevisionToken: seen });
  b.controller.editName('Dari B');
  await b.controller.save('update', options);
  expect(b.state().dialog?.kind).toBe('conflict');
});

it('keeps the draft when the design was deleted elsewhere', async () => {
  const { api, a, b, design } = await setup();
  await a.controller.open({ slotId: design.id, expectedRevision: design.revisionToken });
  a.controller.askDelete({ slotId: design.id, expectedRevision: design.revisionToken });
  await a.controller.confirmDelete();
  b.controller.editName('Dari B');
  await b.controller.save('update', options);
  expect(b.state()).toMatchObject({ notice: 'gone', linkedSlotId: null, displayName: 'Dari B', isDirty: true });
  expect(api.designs.size).toBe(0);
});

it('refuses to delete a version it has not seen', async () => {
  const { api, a, b, design } = await setup();
  const stale = { slotId: design.id, expectedRevision: design.revisionToken };
  a.controller.editName('Dari A');
  await a.controller.save('update', options);
  b.controller.askDelete(stale);
  await b.controller.confirmDelete();
  expect(b.state().notice).toBe('cloud-changed');
  expect(api.designs.size).toBe(1);
});

it('keeps draft and link when the session ends, so signing in again can finish the save', async () => {
  const { api, a, design } = await setup();
  const { revisionToken } = design;
  a.controller.editName('Belum tersimpan');
  api.endAllSessions();
  await a.controller.save('update', options);
  expect(a.state()).toMatchObject({ notice: 'unauthenticated', displayName: 'Belum tersimpan', isDirty: true,
    linkedSlotId: design.id, linkedRevisionToken: revisionToken });
  await a.cloud.signInWithGoogle('sari');
  a.controller.useRepository(a.cloud.repository, { keepLink: true });
  await a.controller.save('update', options);
  expect(design.displayName).toBe('Belum tersimpan');
});

it('drops the link but not the draft for another account', async () => {
  const { a } = await setup();
  a.controller.editName('Draf');
  a.controller.useRepository(a.cloud.repository);
  expect(a.state()).toMatchObject({ linkedSlotId: null, displayName: 'Draf', isDirty: true });
});

it('switches storage only after a running save has finished', async () => {
  const { api, a } = await setup();
  const local = localRepository();
  let release = () => {};
  const saving = a.controller.save('new', { ...options, capture: () => new Promise(resolve => { release = () => resolve(null); }) });
  a.controller.useRepository(local);
  expect(a.state().remote).toBe(true);
  release();
  await saving;
  expect(api.designs.size).toBe(2);
  expect(a.state()).toMatchObject({ remote: false, linkedSlotId: null });
});

it('re-links a draft to its imported slot, unless the slot has changed or something else was opened', async () => {
  const { a: { cloud }, design } = await setup();
  const target = { slotId: design.id, expectedRevision: design.revisionToken };
  const start = async () => {
    const controller = createStudioPersistenceController(wp5Context, localRepository());
    controller.editName('Lokal');
    await controller.save('new', options);
    controller.useRepository(cloud.repository);
    await controller.refresh();
    expect(controller.getSnapshot().linkedSlotId).toBeNull();
    return controller;
  };
  const same = await start();
  same.relinkImported({ slotId: 1, expectedRevision: 'local-1' }, target);
  expect(same.getSnapshot()).toMatchObject({ linkedSlotId: design.id, linkedRevisionToken: design.revisionToken, isDirty: false });
  const changed = await start();
  changed.relinkImported({ slotId: 1, expectedRevision: 'other' }, target);
  expect(changed.getSnapshot().linkedSlotId).toBeNull();
  const reset = await start();
  await reset.reset();
  reset.relinkImported({ slotId: 1, expectedRevision: 'local-1' }, target);
  expect(reset.getSnapshot().linkedSlotId).toBeNull();
});

it('opens a copy as unsaved work behind the dirty guard', async () => {
  const { a, design } = await setup();
  a.controller.editName('Draf');
  expect(await a.controller.openCopy(wp5Context.starter, 'Salinan')).toBe(false);
  expect(a.state()).toMatchObject({ displayName: 'Draf', dialog: { kind: 'guard' } });
  a.controller.cancel();
  expect(a.state()).toMatchObject({ displayName: 'Draf', linkedSlotId: design.id });
  await a.controller.openCopy(wp5Context.starter, 'Salinan');
  expect(await a.controller.guard('discard', options)).toBe(true);
  expect(a.state()).toMatchObject({ displayName: 'Salinan', linkedSlotId: null, isDirty: true });
  expect(design.displayName).toBe('Asli');
});

it('clears the Studio on leaving only when leaving worked', async () => {
  const { a } = await setup();
  a.controller.editName('Draf');
  const leave = vi.fn(async () => false);
  await a.controller.leave(leave);
  expect(leave).not.toHaveBeenCalled();
  await a.controller.guard('discard', options);
  expect(a.state().displayName).toBe('Draf');
  leave.mockResolvedValue(true);
  await a.controller.leave(leave);
  await a.controller.guard('discard', options);
  expect(a.state()).toMatchObject({ displayName: '', linkedSlotId: null, isDirty: false });
});

it('shows loading instead of the outdated list after an import', async () => {
  const { a } = await setup();
  const pending = a.controller.reload();
  expect(a.state().slots).toBeNull();
  await pending;
  expect(a.state().slots).toHaveLength(1);
});

it('unlinks but keeps the draft when a refresh shows the design was deleted elsewhere', async () => {
  const { api, a, design } = await setup();
  a.controller.editName('Belum disimpan');
  api.designs.delete(design.id);
  await a.controller.refresh();
  expect(a.state()).toMatchObject({ linkedSlotId: null, notice: 'gone', displayName: 'Belum disimpan', isDirty: true });
});
