/**
 * What the app needs from the cloud, without naming the backend behind it.
 */
import type { SavedDesignV3 } from '../domain/controlledData';
import type { CloudId, DesignRepository, RevisionToken, SlotId } from '../persistence/designRepository';

export interface AccountUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly phoneWa?: string | null;
  readonly emailVerified?: boolean;
  readonly googleLinked?: boolean;
  readonly hasPassword?: boolean;
}

export type CloudField =
  | 'name' | 'email' | 'password' | 'passwordConfirmation' | 'currentPassword' | 'phoneWa';

export type CloudError =
  | 'unauthenticated' | 'network' | 'rate-limited' | 'rejected' | 'gone'
  | 'login-invalid' | 'email-unverified' | 'account-conflict' | 'email-not-verified' | 'link-invalid';

export type CloudResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: CloudError; fields?: readonly CloudField[] };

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
  signInWithEmail(email: string, password: string): Promise<CloudResult<AccountUser>>;
  /**
   * A user is returned when registration also signs in (verification switched off);
   * `null` means the account still has to confirm its email address first.
   */
  register(input: {
    readonly name: string; readonly email: string; readonly password: string; readonly passwordConfirmation: string;
  }): Promise<CloudResult<AccountUser | null>>;
  resendVerification(email: string): Promise<CloudResult<void>>;
  verifyEmail(input: {
    readonly id: string; readonly hash: string; readonly expires: string; readonly signature: string; readonly password: string;
  }): Promise<CloudResult<AccountUser>>;
  updateProfile(input: {
    readonly name: string; readonly phoneWa: string | null;
  }): Promise<CloudResult<AccountUser>>;
  changePassword(input: {
    readonly currentPassword?: string; readonly password: string; readonly passwordConfirmation: string;
  }): Promise<CloudResult<void>>;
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
