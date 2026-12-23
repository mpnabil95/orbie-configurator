import { describe, expect, it, vi } from 'vitest';
import { wp5Context } from '../test/wp5Reference';
import type { SaveDraft } from './designRepository';
import { IndexedDbDesignRepository } from './indexedDbDesignRepository';

const draft: SaveDraft = {
  payload: wp5Context.starter, displayName: '', thumbnail: null,
  defaultNames: { 1: 'Design Slot 1', 2: 'Design Slot 2', 3: 'Design Slot 3', 4: 'Design Slot 4', 5: 'Design Slot 5' },
};

type Callback = () => void;
interface Request {
  onsuccess?: Callback;
  onblocked?: Callback;
  onupgradeneeded?: Callback;
  result?: unknown;
  error?: DOMException;
}

function harness() {
  const records = new Map<number, unknown>();
  const ends: Callback[] = [];
  const controls = { hold: false, abort: false, quota: false, blocked: false };
  const db = {
    close: vi.fn(),
    onversionchange: undefined as Callback | undefined,
    objectStoreNames: { contains: () => false },
    createObjectStore: vi.fn(),
    transaction(_name: string, mode: IDBTransactionMode) {
      const pending = new Map(records);
      let outstanding = 0;
      let failed = false;
      const tx = {
        error: null,
        oncomplete: undefined as Callback | undefined,
        onabort: undefined as Callback | undefined,
        onerror: undefined as ((event: { target: Request }) => void) | undefined,
        objectStore() {
          function request(action: () => unknown, write = false): Request {
            const result: Request = {};
            outstanding++;
            queueMicrotask(() => {
              if (controls.quota && write) {
                failed = true;
                result.error = new DOMException('quota', 'QuotaExceededError');
                tx.onerror?.({ target: result });
              } else {
                result.result = action();
                result.onsuccess?.();
              }
              if (--outstanding === 0) {
                const finish = () => {
                  if (controls.abort || failed) tx.onabort?.();
                  else {
                    if (mode === 'readwrite') {
                      records.clear();
                      pending.forEach((value, key) => records.set(key, value));
                    }
                    tx.oncomplete?.();
                  }
                };
                if (controls.hold) ends.push(finish);
                else queueMicrotask(finish);
              }
            });
            return result;
          }
          const put = (value: { slotId: number }) => request(() => pending.set(value.slotId, structuredClone(value)), true);
          return {
            get: (id: number) => request(() => pending.get(id)),
            add: put, put,
            delete: (id: number) => request(() => pending.delete(id), true),
          };
        },
      };
      return tx;
    },
  };
  const open = vi.fn(() => {
    const request: Request = { result: db };
    queueMicrotask(() => {
      if (controls.blocked) request.onblocked?.();
      else request.onupgradeneeded?.();
      queueMicrotask(() => request.onsuccess?.());
    });
    return request;
  });
  let revision = 0;
  const repository = new IndexedDbDesignRepository(wp5Context.catalog, {
    factory: () => ({ open }) as unknown as IDBFactory,
    token: () => String(++revision), now: () => new Date('2026-12-23T00:00:00Z'),
  });
  return { repository, records, ends, controls, db, open };
}

describe('IndexedDB design repository', () => {
  it('creates the fixed schema, allocates 1–5 and refills the deleted key', async () => {
    const { repository, open, db } = harness();
    for (const slotId of [1, 2, 3, 4, 5]) {
      expect(await repository.saveNew(draft)).toMatchObject({ ok: true, value: { slotId, displayName: 'Design Slot ' + slotId } });
    }
    expect(open).toHaveBeenCalledWith('orbie-designs', 1);
    expect(db.createObjectStore).toHaveBeenCalledWith('designSlots', { keyPath: 'slotId' });
    expect(await repository.saveNew(draft)).toEqual({ ok: false, code: 'full' });
    expect(await repository.delete({ slotId: 2, expectedRevision: '2' })).toMatchObject({ ok: true });
    expect(await repository.read(2)).toEqual({ ok: true, value: { kind: 'empty', slotId: 2 } });
    expect(await repository.read(3)).toMatchObject({ ok: true, value: { metadata: { revisionToken: '3' } } });
    expect(await repository.saveNew(draft)).toMatchObject({ ok: true, value: { slotId: 2 } });
  });

  it('checks revision inside mutations and recovers a malformed occupied row', async () => {
    const { repository, records } = harness();
    await repository.saveNew(draft);
    expect(await repository.update(1, '1', draft)).toMatchObject({ ok: true, value: { revisionToken: '2' } });
    const stale = { slotId: 1, expectedRevision: '1' } as const;
    for (const result of [await repository.update(1, '1', draft), await repository.replace(stale, draft), await repository.delete(stale)]) {
      expect(result).toEqual({ ok: false, code: 'conflict' });
    }
    const recovery = { slotId: 4, expectedRevision: null } as const;
    expect(await repository.replace(recovery, draft)).toEqual({ ok: false, code: 'conflict' });
    records.set(4, { slotId: 4 });
    expect(await repository.read(4)).toMatchObject({ ok: true, value: { kind: 'corrupt', revisionToken: null } });
    expect(await repository.replace(recovery, draft)).toMatchObject({ ok: true });
    expect(await repository.delete(recovery)).toEqual({ ok: false, code: 'conflict' });
    records.set(4, { slotId: 4 });
    expect(await repository.delete(recovery)).toMatchObject({ ok: true });
  });

  it('stores an exact WP-3 envelope with external metadata and validates names by code point', async () => {
    const { repository, records } = harness();
    const name = '✨😀'.repeat(30);
    expect(await repository.saveNew({ ...draft, displayName: ' ' + name + ' ' })).toMatchObject({
      ok: true, value: { displayName: name, lastSavedAt: '2026-12-23T00:00:00.000Z' },
    });
    const stored = records.get(1) as { payload: typeof draft.payload };
    expect(Object.keys(stored)).toHaveLength(6);
    expect(stored.payload).toEqual(draft.payload);
    expect(Object.keys(stored.payload)).toHaveLength(7);
    expect(stored.payload.instances.every(row => Object.keys(row).length === 3)).toBe(true);
    expect(stored.payload.attachments.every(row => Object.keys(row).length === 5)).toBe(true);
    expect(await repository.saveNew({ ...draft, displayName: name + '😀' })).toEqual({ ok: false, code: 'invalid-input' });
    expect(await repository.saveNew({ ...draft, payload: { ...draft.payload, fixtureVersion: '2.0.0' } })).toEqual({ ok: false, code: 'invalid-input' });
  });

  it('handles unavailable, blocked/retry and version change', async () => {
    const { repository, controls, db, open } = harness();
    const unavailable = new IndexedDbDesignRepository(wp5Context.catalog, { factory: () => undefined });
    expect(await unavailable.list()).toEqual({ ok: false, code: 'unavailable' });
    controls.blocked = true;
    expect(await repository.read(1)).toEqual({ ok: false, code: 'blocked' });
    expect(db.close).toHaveBeenCalledTimes(1);
    controls.blocked = false;
    expect(await repository.read(1)).toMatchObject({ ok: true });
    db.onversionchange?.();
    expect(db.close).toHaveBeenCalledTimes(2);
    expect(await repository.read(1)).toMatchObject({ ok: true });
    expect(open).toHaveBeenCalledTimes(3);
  });

  it('waits for transaction completion and surfaces quota and abort without committing', async () => {
    const { repository, controls, records, ends } = harness();
    controls.hold = true;
    const settled = vi.fn();
    const writing = repository.saveNew(draft).then(settled);
    await vi.waitFor(() => expect(ends).toHaveLength(1));
    expect(settled).not.toHaveBeenCalled();
    expect(records.size).toBe(0);
    ends.shift()?.();
    await writing;
    expect(settled).toHaveBeenCalledWith(expect.objectContaining({ ok: true }));
    controls.hold = false;
    controls.quota = true;
    expect(await repository.saveNew(draft)).toEqual({ ok: false, code: 'quota' });
    controls.quota = false;
    controls.abort = true;
    expect(await repository.saveNew(draft)).toEqual({ ok: false, code: 'aborted' });
    expect(records.size).toBe(1);
  });
});
