import { expect, it, vi } from 'vitest';
import { wp5Context } from '../test/wp5Reference';
import {
  SLOT_IDS, type DesignRepository, type RepoResult, type SaveDraft, type SlotId, type SlotMetadata,
  type SlotRead, type SlotTarget,
} from '../persistence/designRepository';
import { createStudioPersistenceController, type SaveOptions } from './studioPersistenceController';

const ok = <T>(value: T): RepoResult<T> => ({ ok: true, value });
const conflict = { ok: false, code: 'conflict' } as const;
const options: SaveOptions = {
  defaultNames: { 1: 'Design Slot 1', 2: 'Design Slot 2', 3: 'Design Slot 3', 4: 'Design Slot 4', 5: 'Design Slot 5' },
  capture: async () => null,
};
const first = { slotId: 1, expectedRevision: '1' } as const;
const second = { slotId: 2, expectedRevision: '2' } as const;

function setup() {
  const rows = new Map<SlotId, Extract<SlotRead, { kind: 'occupied' }>>();
  let revision = 0;
  function write(slotId: SlotId, draft: SaveDraft): RepoResult<SlotMetadata> {
    const metadata = {
      slotId, displayName: draft.displayName.trim() || draft.defaultNames[slotId],
      revisionToken: String(++revision), thumbnail: draft.thumbnail, lastSavedAt: new Date(0).toISOString(),
    };
    rows.set(slotId, { kind: 'occupied', metadata, payload: draft.payload });
    return ok(metadata);
  }
  function row(slotId: SlotId): SlotRead { return rows.get(slotId) ?? { kind: 'empty', slotId }; }
  function matches({ slotId, expectedRevision }: SlotTarget) {
    return rows.get(slotId)?.metadata.revisionToken === expectedRevision;
  }
  const repository = {
    list: vi.fn(async () => ok(SLOT_IDS.map(row))),
    read: vi.fn(async (slotId: SlotId) => ok(row(slotId))),
    saveNew: vi.fn(async (draft: SaveDraft): Promise<RepoResult<SlotMetadata>> => {
      const free = SLOT_IDS.find(id => !rows.has(id));
      return free ? write(free, draft) : { ok: false, code: 'full' };
    }),
    update: vi.fn(async (slotId: SlotId, expectedRevision: string, draft: SaveDraft) =>
      matches({ slotId, expectedRevision }) ? write(slotId, draft) : conflict),
    replace: vi.fn(async (target: SlotTarget, draft: SaveDraft) => matches(target) ? write(target.slotId, draft) : conflict),
    delete: vi.fn(async (target: SlotTarget) => {
      if (!matches(target)) return conflict;
      rows.delete(target.slotId);
      return ok(undefined);
    }),
  } satisfies DesignRepository;
  const controller = createStudioPersistenceController(wp5Context, repository);
  return { controller, rows, repository, state: controller.getSnapshot };
}

it('tracks only semantic design and trimmed name and becomes clean after undo or redo to saved values', async () => {
  const { controller, state } = setup();
  controller.dispatch({ type: 'SELECT_INSTANCE', instanceId: wp5Context.starter.instances.at(-1)!.id });
  expect(state().isDirty).toBe(false);
  controller.dispatch({ type: 'SELECT_INSTANCE', instanceId: 'instance-base' });
  const base = wp5Context.catalog.productById[wp5Context.starter.instances[0].productId];
  const newColor = base.allowedColors.find(color => color.colorId !== wp5Context.starter.instances[0].colorId)!;
  controller.dispatch({ type: 'SET_INSTANCE_COLOR', colorId: newColor.colorId });
  expect(state().isDirty).toBe(true);
  controller.dispatch({ type: 'UNDO' });
  expect(state().isDirty).toBe(false);
  controller.dispatch({ type: 'REDO' });
  controller.editName('A');
  await controller.save('new', options);
  controller.dispatch({ type: 'UNDO' });
  expect(state().isDirty).toBe(true);
  controller.dispatch({ type: 'REDO' });
  controller.editName(' A ');
  expect(state().isDirty).toBe(false);
});

it('writes fresh thumbnails or null and unlinks after a stale update', async () => {
  const { controller, rows, repository, state } = setup();
  await controller.save('new', { ...options, capture: async () => 'data:image/png;base64,AAAA' });
  expect(rows.get(1)?.metadata.thumbnail).toContain('AAAA');
  controller.editName('New');
  await controller.save('update', { ...options, capture: async () => 'data:image/png;base64,' + 'A'.repeat(262_144) });
  expect(rows.get(1)?.metadata.thumbnail).toBeNull();
  expect(state().linkedRevisionToken).toBe('2');
  await repository.update(1, '2', { ...repository.saveNew.mock.calls[0][0], displayName: 'Other tab' });
  controller.editName('Draft');
  await controller.save('update', options);
  expect(state()).toMatchObject({ linkedSlotId: null, displayName: 'Draft', isDirty: true, notice: 'conflict' });
});

it('supports cancel, discard and save first for reopen, including updating the reopen target itself', async () => {
  const { controller, state, repository } = setup();
  await controller.save('new', options);
  controller.editName('Edited');
  await controller.open(first);
  expect(state().dialog?.kind).toBe('guard');
  controller.cancel();
  expect(state()).toMatchObject({ displayName: 'Edited', isDirty: true });
  await controller.open(first);
  expect(await controller.guard('discard', options)).toBe(true);
  expect(state()).toMatchObject({ displayName: 'Design Slot 1', isDirty: false });
  controller.editName('Save this');
  await controller.open(first);
  expect(await controller.guard('save', options)).toBe(true);
  expect(repository.read).toHaveBeenLastCalledWith(1);
  expect(state()).toMatchObject({ displayName: 'Save this', isDirty: false, linkedRevisionToken: '2' });
  expect(state().studio.history.past).toEqual([]);
});

it('supports cancel, discard and save first for Reset to Starter', async () => {
  const { controller, state, rows } = setup();
  controller.editName('Draft');
  await controller.reset();
  controller.cancel();
  expect(state().displayName).toBe('Draft');
  await controller.reset();
  await controller.guard('discard', options);
  expect(state()).toMatchObject({ displayName: '', linkedSlotId: null, isDirty: false });
  controller.editName('Keep this');
  await controller.reset();
  await controller.guard('save', options);
  expect(rows.get(1)?.metadata.displayName).toBe('Keep this');
  expect(state()).toMatchObject({ displayName: '', linkedSlotId: null, isDirty: false });
  expect(state().studio.history).toEqual({ present: wp5Context.starter, past: [], future: [] });
});

it('requires full-slot confirmation, reserves the reopen target and revalidates it after saving', async () => {
  const { controller, state, rows, repository } = setup();
  for (const id of SLOT_IDS) {
    await controller.save('new', options);
    expect(state().linkedSlotId).toBe(id);
  }
  await controller.reset();
  controller.editName('Unlinked draft');
  await controller.open(first);
  await controller.guard('save', options);
  expect(state().dialog?.kind).toBe('overwrite');
  expect(await controller.overwrite(first, options)).toBe(false);
  expect(repository.replace).not.toHaveBeenCalled();
  const original = rows.get(1)!;
  rows.set(1, { ...original, metadata: { ...original.metadata, revisionToken: 'other' } });
  expect(await controller.overwrite(second, options)).toBe(false);
  expect(state()).toMatchObject({ displayName: 'Unlinked draft', linkedSlotId: 2, notice: 'conflict', dialog: null });
  expect(rows.get(2)?.metadata.displayName).toBe('Unlinked draft');
});

it('classifies rejected payloads and preserves active history by reference', async () => {
  const { controller, rows, state } = setup();
  await controller.save('new', options);
  const original = rows.get(1)!;
  const history = state().studio.history;
  rows.set(1, { ...original, payload: { ...wp5Context.starter, fixtureVersion: '2.0.0' } });
  expect(await controller.open(first)).toBe(false);
  expect(state().notice).toBe('incompatible');
  rows.set(1, { ...original, payload: { ...wp5Context.starter, attachments: [] } });
  expect(await controller.open(first)).toBe(false);
  expect(state().notice).toBe('corrupt');
  expect(state().studio.history).toBe(history);
});

it('aborts reopen on failed or canceled Save First and preserves the draft', async () => {
  const { controller, state, repository } = setup();
  await controller.save('new', options);
  await controller.save('new', options);
  controller.editName('Keep');
  const draft = state().studio.history;
  await controller.open(first);
  repository.update.mockResolvedValueOnce(conflict);
  expect(await controller.guard('save', options)).toBe(false);
  expect(repository.read).not.toHaveBeenCalled();
  expect(state()).toMatchObject({ isDirty: true, displayName: 'Keep', linkedSlotId: null, notice: 'conflict' });
  await controller.open(first);
  repository.saveNew.mockResolvedValueOnce({ ok: false, code: 'full' });
  await controller.guard('save', options);
  controller.cancel();
  expect(state().studio.history).toBe(draft);
  expect(repository.read).not.toHaveBeenCalled();
});

it('serializes saves and preserves the active graph, name and history when deleting its link', async () => {
  const { controller, state, repository } = setup();
  let finish!: (value: string | null) => void;
  const saving = controller.save('new', { ...options, capture: () => new Promise(resolve => { finish = resolve; }) });
  expect(state().busy).toBe(true);
  await controller.save('new', options);
  controller.editName('Ignored while busy');
  finish(null);
  await saving;
  expect(repository.saveNew).toHaveBeenCalledTimes(1);
  const original = state().studio.history;
  controller.askDelete(first);
  expect(repository.delete).not.toHaveBeenCalled();
  await controller.confirmDelete();
  expect(state()).toMatchObject({ linkedSlotId: null, linkedRevisionToken: null, displayName: 'Design Slot 1' });
  expect(state().studio.history).toBe(original);
});

it('deletes leaves immediately and confirms an entire branch as one undoable step', () => {
  const { controller, state } = setup();
  const initial = state().studio.history.present;
  expect(controller.requestComponentDelete()).toBe(false);
  controller.dispatch({ type: 'SELECT_INSTANCE', instanceId: 'instance-charm-starter' });
  expect(controller.requestComponentDelete()).toBe(true);
  expect(state().dialog).toBeNull();
  expect(state().studio.selectedInstanceId).toBe('instance-connector-charm');
  controller.dispatch({ type: 'UNDO' });
  expect(state().studio.history.present).toBe(initial);

  controller.dispatch({ type: 'SELECT_INSTANCE', instanceId: 'instance-split-ring' });
  expect(controller.requestComponentDelete()).toBe(true);
  expect(state().dialog).toEqual({ kind: 'delete-component', instanceId: 'instance-split-ring', descendantCount: 2 });
  controller.cancel();
  expect(state().studio.history.present).toBe(initial);
  controller.requestComponentDelete();
  controller.confirmComponentDelete();
  expect(state().dialog).toBeNull();
  expect(state().studio.history.present.instances.map(instance => instance.id)).toEqual([
    'instance-base', 'instance-connector-top', 'instance-figure-8',
  ]);
  expect(state().studio.selectedInstanceId).toBe('instance-connector-top');
  expect(state().studio.history.past).toEqual([initial]);
  const removed = state().studio.history.present;
  controller.dispatch({ type: 'UNDO' });
  expect(state().studio.history.present).toBe(initial);
  controller.dispatch({ type: 'REDO' });
  expect(state().studio.history.present).toBe(removed);
});

it('exposes the WP-3-validated design only on occupied slot summaries', async () => {
  const { controller, rows, state } = setup();
  await controller.save('new', options);
  const occupied = state().slots?.find(slot => slot.slotId === 1);
  expect(occupied).toMatchObject({ kind: 'occupied', slotId: 1 });
  if (occupied?.kind === 'occupied') expect(occupied.design).toEqual(wp5Context.starter);

  const row = rows.get(1)!;
  rows.set(1, { ...row, payload: { ...wp5Context.starter, fixtureVersion: '2.0.0' } });
  await controller.refresh();
  const rejected = state().slots?.find(slot => slot.slotId === 1);
  expect(rejected?.kind).toBe('incompatible');
  expect('design' in (rejected ?? {})).toBe(false);
});

it('lists the accepted WP-6 payload identity as incompatible', async () => {
  const { controller, rows, state } = setup();
  await controller.save('new', options);
  const row = rows.get(1)!;
  rows.set(1, { ...row, payload: { ...wp5Context.starter, fixtureVersion: '2.3.0', catalogVersion: '1.3.0' } });
  await controller.refresh();
  expect(state().slots?.[0]).toMatchObject({ kind: 'incompatible', slotId: 1 });
});

it('takes new prices without touching the draft, its history, its name or its unsaved state', async () => {
  const { controller, state } = setup();
  controller.editName('Favorit');
  await controller.save('new', options);
  const base = wp5Context.catalog.productById[wp5Context.starter.instances[0].productId];
  const color = base.allowedColors.find(item => item.colorId !== wp5Context.starter.instances[0].colorId)!;
  controller.dispatch({ type: 'SELECT_INSTANCE', instanceId: 'instance-base' });
  controller.dispatch({ type: 'SET_INSTANCE_COLOR', colorId: color.colorId });
  const before = state();
  const products = wp5Context.catalog.products.map(product => ({ ...product, unitPriceIdr: product.unitPriceIdr + 1000 }));
  controller.updateContext({ ...wp5Context, catalog: {
    ...wp5Context.catalog, products, productById: Object.fromEntries(products.map(product => [product.id, product])),
  } });
  const after = state();
  expect(after.studio).toBe(before.studio);
  expect(after).toMatchObject({ isDirty: true, displayName: 'Favorit', linkedSlotId: before.linkedSlotId });
  const price = (session: typeof after) => session.slots!.flatMap(slot => slot.kind === 'occupied' ? [slot.price] : []);
  expect(price(before)).toEqual([8180]);
  expect(price(after)).toEqual([8180 + 1000 * wp5Context.starter.instances.length]);
  controller.dispatch({ type: 'UNDO' });
  expect(state().isDirty).toBe(false);
  controller.dispatch({ type: 'REDO' });
  expect(state().studio.history.present).toEqual(before.studio.history.present);
});
