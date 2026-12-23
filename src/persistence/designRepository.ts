import type { SavedDesignV3 } from '../domain/controlledData';

export const SLOT_IDS = [1, 2, 3, 4, 5] as const;
export const NAME_LIMIT = 60;
export const THUMBNAIL_LIMIT = 262_144;
export type SlotId = typeof SLOT_IDS[number];
export type RevisionToken = string;

export interface SlotMetadata {
  readonly slotId: SlotId;
  readonly displayName: string;
  readonly thumbnail: string | null;
  readonly lastSavedAt: string;
  readonly revisionToken: RevisionToken;
}

export type SlotRead =
  | { kind: 'empty'; slotId: SlotId }
  | { kind: 'occupied'; metadata: SlotMetadata; payload: unknown }
  | { kind: 'corrupt'; slotId: SlotId; revisionToken: RevisionToken | null };

export interface SaveDraft {
  readonly payload: SavedDesignV3;
  readonly displayName: string;
  readonly defaultNames: Readonly<Record<SlotId, string>>;
  readonly thumbnail: string | null;
}

export interface SlotTarget {
  readonly slotId: SlotId;
  readonly expectedRevision: RevisionToken | null;
}

export type RepoError =
  | 'unavailable' | 'blocked' | 'quota' | 'aborted'
  | 'conflict' | 'full' | 'invalid-input' | 'storage-error';

export type RepoResult<T> = { ok: true; value: T } | { ok: false; code: RepoError };

export interface DesignRepository {
  list(): Promise<RepoResult<readonly SlotRead[]>>;
  read(slotId: SlotId): Promise<RepoResult<SlotRead>>;
  saveNew(draft: SaveDraft): Promise<RepoResult<SlotMetadata>>;
  update(slotId: SlotId, expected: RevisionToken, draft: SaveDraft): Promise<RepoResult<SlotMetadata>>;
  replace(target: SlotTarget, draft: SaveDraft): Promise<RepoResult<SlotMetadata>>;
  delete(target: SlotTarget): Promise<RepoResult<void>>;
}

export function validName(name: string) {
  return Array.from(name.trim()).length <= NAME_LIMIT;
}

export function isThumbnail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= THUMBNAIL_LIMIT &&
    /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}
