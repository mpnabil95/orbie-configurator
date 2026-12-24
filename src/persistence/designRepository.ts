import type { SavedDesignV3 } from '../domain/controlledData';

export const SLOT_IDS = [1, 2, 3, 4, 5] as const;
export const NAME_LIMIT = 60;
export const THUMBNAIL_LIMIT = 262_144;
export type SlotId = typeof SLOT_IDS[number];
export type RevisionToken = string;
/** Cloud designs are identified by a UUID and are not limited to the five slots. */
export type CloudId = string;
export type DesignId = SlotId | CloudId;

export interface SlotMetadata<Id extends DesignId = SlotId> {
  readonly slotId: Id;
  readonly displayName: string;
  /** PNG data URL in the browser, short-lived image URL in the cloud. */
  readonly thumbnail: string | null;
  readonly lastSavedAt: string;
  readonly revisionToken: RevisionToken;
  /** Code of the active public link; cloud designs only. */
  readonly shareCode?: string | null;
}

export type SlotRead<Id extends DesignId = SlotId> =
  | { kind: 'empty'; slotId: Id }
  | { kind: 'occupied'; metadata: SlotMetadata<Id>; payload: unknown }
  | { kind: 'corrupt'; slotId: Id; revisionToken: RevisionToken | null };

export interface SaveDraft {
  readonly payload: SavedDesignV3;
  readonly displayName: string;
  readonly defaultNames: Readonly<Record<SlotId, string>>;
  readonly thumbnail: string | null;
  /** Name for an unnamed design outside the numbered slots. */
  readonly fallbackName?: string;
}

export interface SlotTarget<Id extends DesignId = SlotId> {
  readonly slotId: Id;
  readonly expectedRevision: RevisionToken | null;
}

export type RepoError =
  | 'unavailable' | 'blocked' | 'quota' | 'aborted'
  | 'conflict' | 'full' | 'invalid-input' | 'storage-error'
  | 'unauthenticated' | 'network' | 'rate-limited' | 'rejected' | 'gone';

export type RepoResult<T> = { ok: true; value: T } | { ok: false; code: RepoError };

export interface DesignRepository<Id extends DesignId = SlotId> {
  /** True when designs live on a server and may change on other devices. */
  readonly remote?: boolean;
  list(): Promise<RepoResult<readonly SlotRead<Id>[]>>;
  read(slotId: Id): Promise<RepoResult<SlotRead<Id>>>;
  saveNew(draft: SaveDraft): Promise<RepoResult<SlotMetadata<Id>>>;
  update(slotId: Id, expected: RevisionToken, draft: SaveDraft): Promise<RepoResult<SlotMetadata<Id>>>;
  replace(target: SlotTarget<Id>, draft: SaveDraft): Promise<RepoResult<SlotMetadata<Id>>>;
  delete(target: SlotTarget<Id>): Promise<RepoResult<void>>;
}

export function validName(name: string) {
  return Array.from(name.trim()).length <= NAME_LIMIT;
}

export function isThumbnail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= THUMBNAIL_LIMIT &&
    /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}
