import {
  isThumbnail, validName, type CloudId, type DesignRepository, type RepoError, type RepoResult,
  type SaveDraft, type SlotMetadata, type SlotRead, type SlotTarget,
} from '../persistence/designRepository';
import type { ApiClient, ApiResult } from './apiClient';

/** Image URLs are valid for 60 minutes and differ in every answer; reusing one avoids reloading it. */
const IMAGE_URL_REUSE_MS = 50 * 60_000;

type Metadata = SlotMetadata<CloudId>;
type Row = Record<string, unknown>;

export function repoError(result: Extract<ApiResult, { ok: false }>): RepoError & string {
  switch (result.status) {
    case 401: case 419: return 'unauthenticated';
    case 404: return 'gone';
    case 409: return 'conflict';
    case 429: return 'rate-limited';
    default: return result.status >= 400 && result.status < 500 ? 'rejected' : 'network';
  }
}

export class LaravelApiDesignRepository implements DesignRepository<CloudId> {
  readonly remote = true;
  private images = new Map<string, { url: string; at: number }>();

  constructor(private readonly api: ApiClient, private readonly now = () => Date.now()) {}

  async list(): Promise<RepoResult<readonly SlotRead<CloudId>[]>> {
    const result = await this.api.request('GET', '/designs');
    if (!result.ok) return { ok: false, code: repoError(result) };
    const rows = (result.body as { data?: unknown } | null)?.data;
    if (!Array.isArray(rows)) return { ok: false, code: 'network' };
    const known = this.images;
    this.images = new Map();
    const value = (rows as Row[]).filter(row => typeof row?.id === 'string').map(row => this.decode(row, known));
    return { ok: true, value };
  }

  /** The API has no endpoint for a single design. */
  async read(id: CloudId): Promise<RepoResult<SlotRead<CloudId>>> {
    const result = await this.list();
    if (!result.ok) return result;
    const row = result.value.find(slot => (slot.kind === 'occupied' ? slot.metadata.slotId : slot.slotId) === id);
    return { ok: true, value: row ?? { kind: 'empty', slotId: id } };
  }

  saveNew(draft: SaveDraft): Promise<RepoResult<Metadata>> {
    return this.write('POST', '/designs', draft);
  }

  update(id: CloudId, revisionToken: string, draft: SaveDraft): Promise<RepoResult<Metadata>> {
    return this.write('PUT', `/designs/${encodeURIComponent(id)}`, draft, revisionToken);
  }

  replace({ slotId, expectedRevision }: SlotTarget<CloudId>, draft: SaveDraft): Promise<RepoResult<Metadata>> {
    return expectedRevision ? this.update(slotId, expectedRevision, draft)
      : Promise.resolve({ ok: false, code: 'invalid-input' });
  }

  async delete({ slotId, expectedRevision }: SlotTarget<CloudId>): Promise<RepoResult<void>> {
    if (!expectedRevision) return { ok: false, code: 'invalid-input' };
    const result = await this.api.request('DELETE', `/designs/${encodeURIComponent(slotId)}`, { revisionToken: expectedRevision });
    return result.ok ? { ok: true, value: undefined } : { ok: false, code: repoError(result) };
  }

  private async write(method: string, path: string, draft: SaveDraft, revisionToken?: string): Promise<RepoResult<Metadata>> {
    const displayName = draft.displayName.trim() || draft.fallbackName?.trim();
    if (!displayName || !validName(displayName)) return { ok: false, code: 'invalid-input' };
    const result = await this.api.request(method, path, {
      displayName, payloadV3: draft.payload, revisionToken,
      thumbnailBase64: isThumbnail(draft.thumbnail) ? draft.thumbnail : null,
    });
    if (!result.ok) return { ok: false, code: repoError(result) };
    const row = this.decode(((result.body as { data?: Row } | null)?.data) ?? {}, this.images);
    return row.kind === 'occupied' ? { ok: true, value: row.metadata } : { ok: false, code: 'network' };
  }

  private decode(row: Row, known: ReadonlyMap<string, { url: string; at: number }>): SlotRead<CloudId> {
    const { id, displayName, thumbnailUrl, lastSavedAt, revisionToken, shareCode, isPublicShare } = row;
    const token = typeof revisionToken === 'string' && revisionToken ? revisionToken : null;
    if (typeof id !== 'string' || !token || typeof displayName !== 'string' || !displayName ||
        typeof lastSavedAt !== 'string' || !Number.isFinite(Date.parse(lastSavedAt)) || !Object.hasOwn(row, 'payloadV3')) {
      return { kind: 'corrupt', slotId: String(id), revisionToken: token };
    }
    let thumbnail: string | null = null;
    if (typeof thumbnailUrl === 'string') {
      const earlier = known.get(token);
      const image = earlier && this.now() - earlier.at < IMAGE_URL_REUSE_MS ? earlier : { url: thumbnailUrl, at: this.now() };
      this.images.set(token, image);
      thumbnail = image.url;
    }
    return {
      kind: 'occupied', payload: row.payloadV3,
      metadata: {
        slotId: id, displayName, thumbnail, lastSavedAt, revisionToken: token,
        shareCode: isPublicShare === true && typeof shareCode === 'string' ? shareCode : null,
      },
    };
  }
}
