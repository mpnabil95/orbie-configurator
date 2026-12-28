import type {
  AccountUser, CloudError, CloudField, CloudResult, CloudServices, ImportReport,
} from '../application/cloudPorts';
import type { SlotId } from '../persistence/designRepository';
import { createApiClient, type ApiClientOptions, type ApiResult } from './apiClient';
import { mountGoogleButton } from './googleIdentity';
import { LaravelApiDesignRepository, repoError } from './laravelApiDesignRepository';

type Env = Readonly<Record<string, unknown>>;
type Failure = Extract<ApiResult, { ok: false }>;

const LOGIN_ERRORS: Readonly<Record<string, CloudError>> = {
  GOOGLE_TOKEN_INVALID: 'login-invalid',
  INVALID_CREDENTIALS: 'login-invalid',
  GOOGLE_EMAIL_UNVERIFIED: 'email-unverified',
  GOOGLE_ACCOUNT_CONFLICT: 'account-conflict',
  EMAIL_NOT_VERIFIED: 'email-not-verified',
  VERIFICATION_LINK_INVALID: 'link-invalid',
};

const FIELD_NAMES: readonly string[] = [
  'name', 'email', 'password', 'passwordConfirmation', 'currentPassword', 'phoneWa',
];

/** Field names from a VALIDATION_FAILED answer; messages stay with the UI so both locales work. */
function validationFields(result: Failure): readonly CloudField[] {
  if (result.code !== 'VALIDATION_FAILED') return [];
  const fields = (result.details as { fields?: Record<string, unknown> } | undefined)?.fields;
  if (!fields || typeof fields !== 'object') return [];
  return Object.keys(fields).filter(name => FIELD_NAMES.includes(name)) as CloudField[];
}

function cloudError(result: Failure): CloudError {
  const code = repoError(result);
  return code === 'unauthenticated' || code === 'gone' || code === 'rate-limited' || code === 'network' ? code : 'rejected';
}

type FailureResult = { ok: false; code: CloudError; fields?: readonly CloudField[] };

function toFailure(result: Failure, code: CloudError): FailureResult {
  const fields = validationFields(result);
  return fields.length ? { ok: false, code, fields } : { ok: false, code };
}

function userFields(user: Record<string, unknown>): AccountUser {
  return {
    id: String(user.id),
    name: String(user.name ?? ''),
    email: String(user.email ?? ''),
    ...(typeof user.phoneWa === 'string' || user.phoneWa === null ? { phoneWa: user.phoneWa as string | null } : {}),
    ...(typeof user.emailVerified === 'boolean' ? { emailVerified: user.emailVerified } : {}),
    ...(typeof user.googleLinked === 'boolean' ? { googleLinked: user.googleLinked } : {}),
    ...(typeof user.hasPassword === 'boolean' ? { hasPassword: user.hasPassword } : {}),
  };
}

function toUser(result: ApiResult, failure: (result: Failure) => CloudError = cloudError): CloudResult<AccountUser> {
  if (!result.ok) {
    const fields = validationFields(result);
    return fields.length ? { ok: false, code: failure(result), fields } : { ok: false, code: failure(result) };
  }
  const user = (result.body as { user?: Record<string, unknown> } | null)?.user;
  return typeof user?.id === 'string' ? { ok: true, value: userFields(user) } : { ok: false, code: 'network' };
}

function voidResult(result: ApiResult): CloudResult<void> {
  return result.ok ? { ok: true, value: undefined } : toFailure(result, cloudError(result));
}

/** Null when no API is configured: the app then runs exactly as a local-only build. */
export function createCloudServices(
  env: Env = import.meta.env, overrides: Partial<ApiClientOptions> = {},
): CloudServices | null {
  const baseUrl = typeof env.VITE_API_BASE_URL === 'string' ? env.VITE_API_BASE_URL.trim() : '';
  if (!baseUrl) return null;
  const clientId = typeof env.VITE_GOOGLE_CLIENT_ID === 'string' ? env.VITE_GOOGLE_CLIENT_ID.trim() : '';
  const api = createApiClient({ baseUrl, ...overrides });
  const send = overrides.fetch ?? ((...args: Parameters<typeof fetch>) => globalThis.fetch(...args));

  async function signIn(path: string, body: unknown) {
    const result = toUser(await api.request('POST', path, body),
      failure => LOGIN_ERRORS[failure.code] ?? (failure.status === 419 ? 'network' : cloudError(failure)));
    // A refused login leaves a cookie behind that would look like a session next time.
    if (!result.ok) api.forgetSession();
    return result;
  }

  const failOf = (result: ApiResult): FailureResult => {
    if (result.ok) throw new Error('unreachable');
    return toFailure(result, LOGIN_ERRORS[result.code] ?? (result.status === 419 ? 'network' : cloudError(result)));
  };

  return {
    repository: new LaravelApiDesignRepository(api),
    mayHaveSession: api.mayHaveSession,
    onSessionLost: api.onSessionLost,
    me: async () => toUser(await api.request('GET', '/auth/me')),
    async designCount() {
      const result = await api.request('GET', '/auth/me');
      if (!result.ok) return { ok: false, code: cloudError(result) };
      const count = (result.body as { cloudDesignCount?: unknown } | null)?.cloudDesignCount;
      return typeof count === 'number' ? { ok: true, value: count } : { ok: false, code: 'network' };
    },
    signInWithGoogle: idToken => signIn('/auth/google', { id_token: idToken }),
    signInWithEmail: (email, password) => signIn('/auth/login', { email, password }),
    async register(input) {
      const result = await api.request('POST', '/auth/register', input);
      if (!result.ok) {
        if (result.status === 422) api.forgetSession();
        return toFailure(result, cloudError(result));
      }
      // Verification switched off answers with the signed-in user; switched on it only accepts.
      const user = (result.body as { user?: Record<string, unknown> } | null)?.user;
      return typeof user?.id === 'string'
        ? { ok: true, value: userFields(user) }
        : { ok: true, value: null };
    },
    async resendVerification(email) {
      return voidResult(await api.request('POST', '/auth/email/resend', { email }));
    },
    async verifyEmail({ id, hash, expires, signature, password }) {
      const query = new URLSearchParams({ expires, signature });
      const result = await api.request(
        'POST', `/auth/email/verify/${encodeURIComponent(id)}/${encodeURIComponent(hash)}?${query}`, { password },
      );
      if (!result.ok) {
        api.forgetSession();
        return failOf(result);
      }
      return toUser(result);
    },
    async updateProfile(input) {
      return toUser(await api.request('PATCH', '/auth/profile', input));
    },
    async changePassword(input) {
      return voidResult(await api.request('PUT', '/auth/password', input));
    },
    // Written as a literal check so production builds drop this branch.
    ...(import.meta.env.DEV
      ? { signInWithPassword: (email: string, password: string) => signIn('/auth/dev-login', { email, password }) }
      : {}),
    async signOut() {
      const result = await api.request('POST', '/auth/logout');
      if (!result.ok && result.code !== 'UNAUTHENTICATED') return { ok: false, code: cloudError(result) };
      api.forgetSession();
      return { ok: true, value: undefined };
    },
    async importLocal(items) {
      const result = await api.request('POST', '/designs/import-local', {
        items: items.map(({ payload, thumbnail, ...item }) => ({ ...item, payloadV3: payload, thumbnailBase64: thumbnail })),
      });
      if (!result.ok) return { ok: false, code: cloudError(result) };
      return { ok: true, value: decodeReport(result.body, new Set(items.map(item => item.localSlotId))) };
    },
    async share(id) {
      const result = await api.request('POST', `/designs/${encodeURIComponent(id)}/share`);
      if (!result.ok) return { ok: false, code: cloudError(result) };
      const code = (result.body as { shareCode?: unknown } | null)?.shareCode;
      return typeof code === 'string' ? { ok: true, value: code } : { ok: false, code: 'network' };
    },
    async unshare(id) {
      const result = await api.request('DELETE', `/designs/${encodeURIComponent(id)}/share`);
      return result.ok ? { ok: true, value: undefined } : { ok: false, code: cloudError(result) };
    },
    async shared(shareCode) {
      const result = await api.request('GET', `/shared/${encodeURIComponent(shareCode)}`, undefined, { anonymous: true });
      if (!result.ok) return { ok: false, code: cloudError(result) };
      const data = (result.body as { data?: Record<string, unknown> } | null)?.data;
      return data && typeof data.displayName === 'string'
        ? { ok: true, value: { displayName: data.displayName, payload: data.payloadV3, lastSavedAt: String(data.lastSavedAt ?? '') } }
        : { ok: false, code: 'network' };
    },
    async loadImage(url) {
      try {
        const response = await send(url, { credentials: 'omit' });
        if (!response.ok) return null;
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes[0] !== 0x89 || bytes[1] !== 0x50) return null;
        let binary = '';
        for (const byte of bytes) binary += String.fromCharCode(byte);
        return `data:image/png;base64,${btoa(binary)}`;
      } catch {
        return null;
      }
    },
    mountGoogleButton: clientId ? (target, options) => mountGoogleButton(clientId, target, options) : null,
  };
}

/** Only slots that were sent and have a usable cloud design count as imported. */
function decodeReport(body: unknown, sent: ReadonlySet<SlotId>): ImportReport {
  const { imported, rejected } = (body ?? {}) as { imported?: unknown; rejected?: unknown };
  const rows = (value: unknown) => (Array.isArray(value) ? value as Record<string, unknown>[] : [])
    .filter(row => sent.has(row?.localSlotId as SlotId));
  return {
    imported: rows(imported).flatMap(row => {
      const design = row.design as { id?: unknown; revisionToken?: unknown } | undefined;
      return typeof design?.id === 'string' && typeof design.revisionToken === 'string'
        ? [{ localSlotId: row.localSlotId as SlotId, alreadyImported: row.alreadyImported === true,
            cloudId: design.id, revisionToken: design.revisionToken }] : [];
    }),
    rejected: rows(rejected).map(row => row.localSlotId as SlotId),
  };
}
