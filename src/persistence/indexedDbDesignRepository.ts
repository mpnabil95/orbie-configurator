import type { CatalogProjection } from '../domain/controlledData';
import { serializeSavedDesignV3 } from '../domain/savedDesignSerializer';
import {
  SLOT_IDS, isThumbnail, validName, type DesignRepository, type RepoError, type RepoResult,
  type SaveDraft, type SlotId, type SlotMetadata, type SlotRead, type SlotTarget,
} from './designRepository';

const STORE = 'designSlots';
const success = <T>(value: T): RepoResult<T> => ({ ok: true, value });
const failure = (code: RepoError) => ({ ok: false, code } as const);

function storageError(error: unknown, fallback: RepoError = 'storage-error'): RepoError {
  if (error instanceof Error || error instanceof DOMException) {
    if (error.name === 'QuotaExceededError') return 'quota';
    if (error.name === 'AbortError') return 'aborted';
    if (error.name === 'SecurityError') return 'unavailable';
  }
  return fallback;
}

function revision(value: unknown): string | null {
  return typeof value === 'string' && value.trim() === value && value.length > 0 ? value : null;
}

function decode(slotId: SlotId, value: unknown): SlotRead {
  if (value === undefined) return { kind: 'empty', slotId };
  const record = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const { displayName, thumbnail, lastSavedAt, payload } = record;
  const revisionToken = revision(record.revisionToken);
  if (record.slotId !== slotId || !revisionToken ||
      typeof displayName !== 'string' || !displayName || displayName.trim() !== displayName || !validName(displayName) ||
      (thumbnail !== null && !isThumbnail(thumbnail)) ||
      typeof lastSavedAt !== 'string' || !Number.isFinite(Date.parse(lastSavedAt)) ||
      new Date(lastSavedAt).toISOString() !== lastSavedAt || !Object.hasOwn(record, 'payload')) {
    return { kind: 'corrupt', slotId, revisionToken };
  }
  return { kind: 'occupied', metadata: { slotId, displayName, thumbnail, lastSavedAt, revisionToken }, payload };
}

interface Options {
  readonly factory?: () => IDBFactory | undefined;
  readonly now?: () => Date;
  readonly token?: () => string;
}

type Work<T> = (store: IDBObjectStore, finish: (result: RepoResult<T>) => void) => void;

export class IndexedDbDesignRepository implements DesignRepository {
  private connection?: Promise<RepoResult<IDBDatabase>>;

  constructor(private readonly catalog: CatalogProjection, private readonly options: Options = {}) {}

  private open(): Promise<RepoResult<IDBDatabase>> {
    if (this.connection) return this.connection;
    const pending = new Promise<RepoResult<IDBDatabase>>(resolve => {
      try {
        const factory = this.options.factory ? this.options.factory() : globalThis.indexedDB;
        if (!factory) { resolve(failure('unavailable')); return; }
        const request = factory.open('orbie-designs', 1);
        let blocked = false;
        request.onblocked = () => { blocked = true; resolve(failure('blocked')); };
        request.onerror = () => resolve(failure(storageError(request.error)));
        request.onupgradeneeded = () => {
          if (blocked) request.transaction?.abort();
          else if (!request.result.objectStoreNames.contains(STORE)) {
            request.result.createObjectStore(STORE, { keyPath: 'slotId' });
          }
        };
        request.onsuccess = () => {
          const db = request.result;
          if (blocked) { db.close(); return; }
          const forget = () => { if (this.connection === pending) this.connection = undefined; };
          db.onclose = forget;
          db.onversionchange = () => { db.close(); forget(); };
          resolve(success(db));
        };
      } catch (error) {
        resolve(failure(storageError(error)));
      }
    });
    this.connection = pending;
    void pending.then(result => {
      if (!result.ok && this.connection === pending) this.connection = undefined;
    });
    return pending;
  }

  private async transact<T>(mode: IDBTransactionMode, work: Work<T>): Promise<RepoResult<T>> {
    const opened = await this.open();
    if (!opened.ok) return opened;
    return new Promise(resolve => {
      try {
        const tx = opened.value.transaction(STORE, mode);
        let result: RepoResult<T> = failure('storage-error');
        let requestError: RepoError | undefined;
        tx.onerror = event => { requestError = storageError((event.target as IDBRequest).error); };
        tx.onabort = () => resolve(failure(requestError ?? storageError(tx.error, 'aborted')));
        tx.oncomplete = () => resolve(result);
        work(tx.objectStore(STORE), next => { result = next; });
      } catch (error) {
        resolve(failure(storageError(error)));
      }
    });
  }

  list(): Promise<RepoResult<readonly SlotRead[]>> {
    return this.transact('readonly', (store, finish) => {
      const slots: SlotRead[] = [];
      for (const id of SLOT_IDS) {
        const request = store.get(id);
        request.onsuccess = () => {
          slots.push(decode(id, request.result));
          if (slots.length === SLOT_IDS.length) finish(success(slots));
        };
      }
    });
  }

  read(slotId: SlotId): Promise<RepoResult<SlotRead>> {
    if (!SLOT_IDS.includes(slotId)) return Promise.resolve(failure('invalid-input'));
    return this.transact('readonly', (store, finish) => {
      const request = store.get(slotId);
      request.onsuccess = () => finish(success(decode(slotId, request.result)));
    });
  }

  saveNew(draft: SaveDraft): Promise<RepoResult<SlotMetadata>> {
    return this.save(draft);
  }

  update(slotId: SlotId, expectedRevision: string, draft: SaveDraft): Promise<RepoResult<SlotMetadata>> {
    if (!revision(expectedRevision)) return Promise.resolve(failure('invalid-input'));
    return this.save(draft, { slotId, expectedRevision }, true);
  }

  replace(target: SlotTarget, draft: SaveDraft): Promise<RepoResult<SlotMetadata>> {
    return this.save(draft, target);
  }

  delete(target: SlotTarget): Promise<RepoResult<void>> {
    return this.withTarget(target, false, (store, finish) => {
      store.delete(target.slotId);
      finish(success(undefined));
    });
  }

  private withTarget<T>(target: SlotTarget, requireHealthy: boolean, work: Work<T>): Promise<RepoResult<T>> {
    if (!SLOT_IDS.includes(target.slotId)) return Promise.resolve(failure('invalid-input'));
    return this.transact('readwrite', (store, finish) => {
      const request = store.get(target.slotId);
      request.onsuccess = () => {
        const slot = decode(target.slotId, request.result);
        if (slot.kind === 'empty' || (requireHealthy && slot.kind !== 'occupied') ||
            (slot.kind === 'occupied' ? slot.metadata.revisionToken : slot.revisionToken) !== target.expectedRevision) {
          finish(failure('conflict'));
          return;
        }
        try { work(store, finish); }
        catch (error) { finish(failure(storageError(error))); }
      };
    });
  }

  private save(draft: SaveDraft, target?: SlotTarget, requireHealthy = false): Promise<RepoResult<SlotMetadata>> {
    const design = serializeSavedDesignV3(draft.payload, this.catalog);
    const name = draft.displayName.trim();
    if (!design.ok || !validName(name) || (!name && SLOT_IDS.some(id =>
      !draft.defaultNames[id]?.trim() || !validName(draft.defaultNames[id])))) {
      return Promise.resolve(failure('invalid-input'));
    }
    const write = (slotId: SlotId, store: IDBObjectStore, finish: Parameters<Work<SlotMetadata>>[1]) => {
      try {
        const metadata: SlotMetadata = {
          slotId, displayName: name || draft.defaultNames[slotId].trim(),
          thumbnail: isThumbnail(draft.thumbnail) ? draft.thumbnail : null,
          lastSavedAt: (this.options.now?.() ?? new Date()).toISOString(),
          revisionToken: this.options.token?.() ?? Array.from(
            globalThis.crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0'),
          ).join(''),
        };
        const record = { ...metadata, payload: design.design };
        if (target) store.put(record);
        else store.add(record);
        finish(success(metadata));
      } catch (error) {
        finish(failure(storageError(error)));
      }
    };
    if (target) return this.withTarget(target, requireHealthy, (store, finish) => write(target.slotId, store, finish));

    return this.transact('readwrite', (store, finish) => {
      const findEmpty = (index: number) => {
        const id = SLOT_IDS[index];
        const request = store.get(id);
        request.onsuccess = () => {
          if (request.result === undefined) write(id, store, finish);
          else if (index + 1 === SLOT_IDS.length) finish(failure('full'));
          else findEmpty(index + 1);
        };
      };
      findEmpty(0);
    });
  }
}
