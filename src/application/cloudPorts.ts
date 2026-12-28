/**
 * What the app needs from the cloud, without naming the backend behind it.
 */
import type { SavedDesignV3 } from '../domain/controlledData';
import type { CloudId, DesignRepository, RevisionToken, SlotId } from '../persistence/designRepository';

export interface AccountUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

export type CloudError =
  | 'unauthenticated' | 'network' | 'rate-limited' | 'rejected' | 'gone'
  | 'login-invalid' | 'email-unverified' | 'account-conflict';

export type CloudResult<T> = { ok: true; value: T } | { ok: false; code: CloudError };

export interface ImportItem {
  readonly localSlotId: SlotId;
  /** Lets the server recognise a slot it already imported, so a retry never duplicates it. */
  readonly localRevisionToken: RevisionToken;
  readonly displayName: string;
  readonly payload: SavedDesignV3;
  readonly thumbnail: string | null;
  readonly lastSavedAt: string;
}

export interface ImportReport {
  readonly imported: readonly {
    readonly localSlotId: SlotId;
    readonly alreadyImported: boolean;
    readonly cloudId: CloudId;
    readonly revisionToken: RevisionToken;
  }[];
  readonly rejected: readonly SlotId[];
}

export interface SharedDesign {
  readonly displayName: string;
  /** Untrusted until restored through the domain guard. */
  readonly payload: unknown;
  readonly lastSavedAt: string;
}

export interface CloudServices {
  readonly repository: DesignRepository<CloudId>;
  /** False when this browser certainly has no session, so guests never cause a request. */
  mayHaveSession(): boolean;
  me(): Promise<CloudResult<AccountUser>>;
  /** How many designs this account keeps in the cloud. */
  readonly designCount?: () => Promise<CloudResult<number>>;
  signInWithGoogle(idToken: string): Promise<CloudResult<AccountUser>>;
  /** Only present in development builds. */
  readonly signInWithPassword?: (email: string, password: string) => Promise<CloudResult<AccountUser>>;
  signOut(): Promise<CloudResult<void>>;
  /** Called when a request finds the session gone. Returns the unsubscribe function. */
  onSessionLost(listener: () => void): () => void;
  importLocal(items: readonly ImportItem[]): Promise<CloudResult<ImportReport>>;
  share(id: CloudId): Promise<CloudResult<string>>;
  unshare(id: CloudId): Promise<CloudResult<void>>;
  shared(shareCode: string): Promise<CloudResult<SharedDesign>>;
  /** Stored picture as a PNG data URL, for downloading. */
  loadImage(url: string): Promise<string | null>;
  /** Null when Google login is not configured. */
  readonly mountGoogleButton: ((target: HTMLElement, options: GoogleButtonOptions) => () => void) | null;
}

export interface GoogleButtonOptions {
  readonly locale: string;
  /** Default `signin_with`. */
  readonly text?: 'signin_with' | 'continue_with';
  /** In pixels. Google accepts at most 400. */
  readonly width?: number;
  readonly onToken: (idToken: string) => void;
  readonly onError: () => void;
}
