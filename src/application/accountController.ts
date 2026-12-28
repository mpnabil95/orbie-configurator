import type { DesignRepository } from '../persistence/designRepository';
import type { AccountUser, CloudError, CloudField, CloudResult, CloudServices } from './cloudPorts';
import type { StudioPersistenceController } from './studioPersistenceController';

export interface AccountState {
  /**
   * `expired` keeps the user, because the draft may still be linked to their design.
   * `unreachable` means a session may exist but could not be checked; browser slots are used meanwhile.
   */
  readonly status: 'guest' | 'checking' | 'signed-in' | 'expired' | 'unreachable';
  readonly user: AccountUser | null;
  readonly busy: boolean;
  readonly loginOpen: boolean;
  readonly error: CloudError | null;
  /** Fields the server refused on the last sign-in attempt. */
  readonly fields?: readonly CloudField[];
  /** Another tab signed in with a different account. */
  readonly switched: boolean;
}

export type AccountController = ReturnType<typeof createAccountController>;

export function createAccountController(
  cloud: CloudServices, studio: Pick<StudioPersistenceController, 'useRepository'>, local: DesignRepository,
  /** Runs after someone signed in by hand, not when an earlier session is resumed. */
  onSignedIn: () => void = () => {},
) {
  let state: AccountState = { status: 'guest', user: null, busy: false, loginOpen: false, error: null, switched: false };
  const listeners = new Set<() => void>();

  function publish(patch: Partial<AccountState>) {
    state = { ...state, ...patch };
    listeners.forEach(listener => listener());
  }

  function enter(user: AccountUser) {
    const { status, user: previous } = state;
    const same = previous?.id === user.id;
    if (!(same && status === 'signed-in')) studio.useRepository(cloud.repository, { keepLink: same && status === 'expired' });
    publish({ status: 'signed-in', user, loginOpen: false, error: null, fields: undefined, switched: !!previous && !same });
  }

  function useBrowserSlots() {
    studio.useRepository(local);
    publish({ status: 'guest', user: null, error: null, switched: false });
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    /** Resume an existing session. Guests cause no request. Returns the cleanup function. */
    start() {
      const stop = cloud.onSessionLost(() => { if (state.status === 'signed-in') publish({ status: 'expired' }); });
      if (state.status === 'guest' && cloud.mayHaveSession()) void this.resume();
      return stop;
    },
    async resume() {
      if (state.status === 'signed-in' || state.status === 'checking') return;
      publish({ status: 'checking' });
      const result = await cloud.me();
      if ((state.status as AccountState['status']) !== 'checking') return;
      if (result.ok) enter(result.value);
      else publish({ status: result.code === 'unauthenticated' ? 'guest' : 'unreachable' });
    },
    /** Another tab may have ended the session or changed the account since this one was last used. */
    async verify() {
      const { status, user, busy } = state;
      if (busy || !(status === 'signed-in' || (status === 'expired' && cloud.mayHaveSession()))) return;
      const result = await cloud.me();
      if (result.ok && state.user === user && !state.busy) enter(result.value);
    },
    openLogin: () => publish({ loginOpen: true, error: null, fields: undefined }),
    closeLogin() { if (!state.busy) publish({ loginOpen: false, error: null, fields: undefined }); },
    failLogin: () => publish({ error: 'login-invalid', fields: undefined }),
    async signIn(login: () => Promise<CloudResult<AccountUser>>): Promise<boolean> {
      if (state.busy) return false;
      publish({ busy: true, error: null, fields: undefined });
      const resumed = state.user?.id;
      const result = await login();
      publish({ busy: false });
      if (!result.ok) { publish({ error: result.code, fields: result.fields }); return false; }
      enter(result.value);
      publish({ switched: false });
      if (resumed !== result.value.id) onSignedIn();
      return true;
    },
    /**
     * Registration that also signs in, for when email verification is switched off.
     * Refusals keep their fields in the state, like a refused sign-in.
     */
    async register(input: Parameters<CloudServices['register']>[0]): Promise<boolean> {
      if (state.busy) return false;
      publish({ busy: true, error: null, fields: undefined });
      const resumed = state.user?.id;
      const result = await cloud.register(input);
      publish({ busy: false });
      if (!result.ok) { publish({ error: result.code, fields: result.fields }); return false; }
      if (result.value === null) return false;
      enter(result.value);
      publish({ switched: false });
      if (resumed !== result.value.id) onSignedIn();
      return true;
    },
    /** Replaces the signed-in user's data; only the same account counts. */
    applyUser(user: AccountUser) {
      if (state.user?.id === user.id) publish({ user });
    },
    /** False when the server could not confirm, because the session is then still alive. */
    async signOut(): Promise<boolean> {
      if (state.busy) return false;
      publish({ busy: true, error: null });
      const result = await cloud.signOut();
      publish({ busy: false });
      if (!result.ok) { publish({ error: result.code }); return false; }
      useBrowserSlots();
      return true;
    },
    continueAsGuest: useBrowserSlots,
    dismiss: () => publish({ error: null, fields: undefined, switched: false }),
  };
}
