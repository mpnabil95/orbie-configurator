/**
 * In-memory stand-in for the cloud API. It follows the real rules for cookies, CSRF, revision
 * tokens and repeated imports, so tests can run several browsers against one server.
 */
import type { CookieJar } from '../data/apiClient';

export interface FakeDesign {
  id: string; owner: string; displayName: string; payloadV3: unknown; thumbnail: string | null;
  revisionToken: string; shareCode: string | null; isPublicShare: boolean; lastSavedAt: string; importKey: string | null;
}
interface Call { method: string; path: string; query?: URLSearchParams; credentials?: RequestCredentials; body?: Record<string, unknown> }

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export interface FakeAccount {
  id: string;
  name: string;
  email: string;
  password: string | null;
  phoneWa: string | null;
  emailVerified: boolean;
  googleLinked: boolean;
}

export interface FakeCloudOptions {
  /** Mirrors the server switch: false signs a new registration straight in. */
  readonly emailVerification?: boolean;
}

export function createFakeCloudApi(options: FakeCloudOptions = {}) {
  const designs = new Map<string, FakeDesign>();
  const sessions = new Map<string, { csrf: string; user: string | null }>();
  const accounts = new Map<string, FakeAccount>();
  const links = new Map<string, { expires: string; signature: string }>();
  let counter = 0;
  const next = () => uuid(++counter);
  const accountByEmail = (email: string) => [...accounts.values()].find(row => row.email === email.toLowerCase());

  function resource(design: FakeDesign) {
    return {
      id: design.id, slotNumber: null, displayName: design.displayName, catalogVersionSnapshot: '1.5.0',
      payloadV3: design.payloadV3, revisionToken: design.revisionToken,
      thumbnailUrl: design.thumbnail && `https://r2.example/${design.id}?signature=${next()}`,
      shareCode: design.shareCode, isPublicShare: design.isPublicShare, lastSavedAt: design.lastSavedAt,
    };
  }
  const account = (id: string): FakeAccount => {
    let row = accounts.get(id);
    if (!row) {
      row = { id, name: `Name ${id}`, email: `${id}@example.com`, password: null, phoneWa: null, emailVerified: true, googleLinked: true };
      accounts.set(id, row);
    }
    return row;
  };
  const user = (id: string) => {
    const row = account(id);
    return {
      id: row.id, name: row.name, email: row.email, avatarUrl: null, role: 'customer',
      phoneWa: row.phoneWa, emailVerified: row.emailVerified, googleLinked: row.googleLinked,
      hasPassword: row.password !== null,
    };
  };
  const linkFor = (row: FakeAccount) => {
    const key = row.id;
    let link = links.get(key);
    if (!link) {
      link = { expires: '9999999999', signature: `sig-${row.id}` };
      links.set(key, link);
    }
    return { id: row.id, hash: `hash-${row.id}`, ...link };
  };
  function create(owner: string, body: Record<string, unknown>, importKey: string | null = null) {
    const design: FakeDesign = {
      id: next(), owner, displayName: String(body.displayName), payloadV3: body.payloadV3,
      thumbnail: (body.thumbnailBase64 as string | null) ?? null, revisionToken: next(), shareCode: null,
      isPublicShare: false, lastSavedAt: new Date(counter * 1000).toISOString(), importKey,
    };
    designs.set(design.id, design);
    return design;
  }

  /** One browser: its own cookies, shared by all its tabs. */
  function browser() {
    const jar = new Map<string, string>();
    const calls: Call[] = [];
    const controls = {
      /** 'before' never reaches the server; 'after' loses the answer of a completed request. */
      drop: null as null | { method: string; when: 'before' | 'after' },
      rejectSlots: [] as number[],
      onImport: null as null | (() => void | Promise<void>),
    };
    const cookies: CookieJar = {
      read: () => [...jar].filter(([name]) => name === 'XSRF-TOKEN').map(([name, value]) => `${name}=${value}`).join('; '),
      write: cookie => { if (cookie.includes('Max-Age=0')) jar.delete(cookie.split('=')[0]); },
    };
    const reply = (status: number, body?: unknown) =>
      new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    const fail = (status: number, code: string, details = {}) => reply(status, { error: { code, message: code, details } });

    async function handle(call: Call, headers: Record<string, string>): Promise<Response> {
      const { method, path, body = {} } = call;
      if (path.startsWith('/api/v1/shared/')) {
        const design = [...designs.values()].find(row => row.isPublicShare && row.shareCode === path.split('/').at(-1));
        return design ? reply(200, { data: { shareCode: design.shareCode, displayName: design.displayName,
          payloadV3: design.payloadV3, thumbnailUrl: null, catalogVersionSnapshot: '1.5.0', lastSavedAt: design.lastSavedAt } })
          : fail(404, 'NOT_FOUND');
      }
      let id = jar.get('session') ?? '';
      if (!sessions.has(id)) { id = next(); sessions.set(id, { csrf: `csrf=${next()}`, user: null }); }
      const session = sessions.get(id)!;
      const sync = () => { jar.set('session', id); jar.set('XSRF-TOKEN', encodeURIComponent(session.csrf)); };
      if (path === '/sanctum/csrf-cookie') { sync(); return reply(204); }
      if (method !== 'GET' && headers['X-XSRF-TOKEN'] !== session.csrf) { sync(); return fail(419, 'CSRF_TOKEN_MISMATCH'); }
      sync();
      const validation = (fields: Record<string, string[]>) => fail(422, 'VALIDATION_FAILED', { fields });
      const emailOf = () => String(body.email ?? '').trim().toLowerCase();
      if (path === '/api/v1/auth/google' || path === '/api/v1/auth/dev-login') {
        const name = String(body.id_token ?? body.email);
        if (name === 'bad') return fail(401, 'GOOGLE_TOKEN_INVALID');
        session.user = name;
        return reply(200, { user: user(name) });
      }
      if (path === '/api/v1/auth/register') {
        const email = emailOf();
        const fields: Record<string, string[]> = {};
        if (!String(body.name ?? '').trim()) fields.name = ['required'];
        if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email)) fields.email = ['invalid'];
        if (String(body.password ?? '').length < 12) fields.password = ['short'];
        if (body.passwordConfirmation !== body.password) fields.passwordConfirmation = ['same'];
        if (Object.keys(fields).length) return validation(fields);
        if (options.emailVerification === false) {
          if (accountByEmail(email)) return validation({ email: ['taken'] });
          const row: FakeAccount = { id: next(), name: String(body.name), email, password: String(body.password),
            phoneWa: null, emailVerified: false, googleLinked: false };
          accounts.set(row.id, row);
          session.user = row.id;
          return reply(201, { user: user(row.id) });
        }
        let row = accountByEmail(email);
        if (!row) {
          row = { id: next(), name: String(body.name), email, password: String(body.password), phoneWa: null,
            emailVerified: false, googleLinked: false };
          accounts.set(row.id, row);
        } else if (!row.emailVerified) {
          row.name = String(body.name);
          row.password = String(body.password);
        }
        linkFor(row);
        return reply(202, { message: 'accepted' });
      }
      if (path === '/api/v1/auth/email/resend') {
        const row = accountByEmail(emailOf());
        if (row && !row.emailVerified) linkFor(row);
        return reply(202, { message: 'accepted' });
      }
      const verifyParts = path.split('/');
      if (verifyParts[4] === 'email' && verifyParts[5] === 'verify') {
        const accountId = decodeURIComponent(verifyParts[6] ?? '');
        const hash = decodeURIComponent(verifyParts[7] ?? '');
        const row = accounts.get(accountId);
        const link = row ? linkFor(row) : null;
        const query = call.query ?? new URLSearchParams();
        if (!row || !link || hash !== link.hash || query.get('expires') !== link.expires || query.get('signature') !== link.signature) {
          return fail(422, 'VERIFICATION_LINK_INVALID');
        }
        if (!String(body.password ?? '').trim()) return validation({ password: ['required'] });
        if (row.password !== String(body.password)) return fail(401, 'INVALID_CREDENTIALS');
        row.emailVerified = true;
        session.user = row.id;
        return reply(200, { user: user(row.id) });
      }
      if (path === '/api/v1/auth/login') {
        const row = accountByEmail(emailOf());
        if (!row || row.password !== String(body.password ?? '')) return fail(401, 'INVALID_CREDENTIALS');
        if (!row.emailVerified && options.emailVerification !== false) return fail(403, 'EMAIL_NOT_VERIFIED');
        session.user = row.id;
        return reply(200, { user: user(row.id) });
      }
      const owner = session.user;
      if (!owner) return fail(401, 'UNAUTHENTICATED');
      if (path === '/api/v1/auth/me') return reply(200, { user: user(owner), cloudDesignCount: 0 });
      if (path === '/api/v1/auth/profile') {
        const row = account(owner);
        const fields: Record<string, string[]> = {};
        if (!String(body.name ?? '').trim() || String(body.name).length > 100) fields.name = ['invalid'];
        const phone = body.phoneWa as string | null | undefined;
        if (phone !== null && phone !== undefined && (!/^(?=.*[0-9])[0-9 +\-.]+$/.test(phone) || phone.length > 25)) fields.phoneWa = ['invalid'];
        if (Object.keys(fields).length) return validation(fields);
        row.name = String(body.name);
        row.phoneWa = phone ?? null;
        return reply(200, { user: user(owner) });
      }
      if (path === '/api/v1/auth/password') {
        const row = account(owner);
        const fields: Record<string, string[]> = {};
        if (row.password !== null && row.password !== String(body.currentPassword ?? '')) fields.currentPassword = ['wrong'];
        if (String(body.password ?? '').length < 12) fields.password = ['short'];
        if (body.passwordConfirmation !== body.password) fields.passwordConfirmation = ['same'];
        if (Object.keys(fields).length) return validation(fields);
        row.password = String(body.password);
        for (const [otherId, other] of sessions) {
          if (otherId !== id && other.user === owner) sessions.delete(otherId);
        }
        return reply(204);
      }
      if (path === '/api/v1/auth/logout') { session.user = null; session.csrf = `csrf=${next()}`; sync(); return reply(204); }
      if (path === '/api/v1/designs' && method === 'GET') {
        return reply(200, { data: [...designs.values()].filter(row => row.owner === owner).reverse().map(resource) });
      }
      if (path === '/api/v1/designs') {
        return body.displayName ? reply(201, { data: resource(create(owner, body)) }) : fail(422, 'VALIDATION_FAILED');
      }
      if (path === '/api/v1/designs/import-local') {
        await controls.onImport?.();
        const imported: unknown[] = [];
        const rejected: unknown[] = [];
        for (const [index, item] of (body.items as Record<string, unknown>[]).entries()) {
          if (controls.rejectSlots.includes(Number(item.localSlotId))) {
            rejected.push({ index, localSlotId: item.localSlotId, error: { code: 'DESIGN_SCHEMA_INVALID' } });
            continue;
          }
          const existing = [...designs.values()].find(row => row.owner === owner && row.importKey === item.localRevisionToken);
          imported.push({ index, localSlotId: item.localSlotId, alreadyImported: !!existing,
            design: resource(existing ?? create(owner, item, String(item.localRevisionToken))) });
        }
        return reply(200, { imported, rejected });
      }
      const [, , , , designId, action] = path.split('/');
      const design = designs.get(designId);
      if (!design || design.owner !== owner) return fail(404, 'NOT_FOUND');
      if (action === 'share') {
        design.isPublicShare = method === 'POST';
        design.shareCode ??= `orb-${++counter}`;
        return method === 'POST' ? reply(200, { shareCode: design.shareCode, shareUrl: '' }) : reply(204);
      }
      if (body.revisionToken !== design.revisionToken) {
        return fail(409, 'REVISION_CONFLICT', { latestRevisionToken: design.revisionToken, lastSavedAt: design.lastSavedAt });
      }
      if (method === 'DELETE') { designs.delete(design.id); return reply(204); }
      Object.assign(design, { displayName: body.displayName, payloadV3: body.payloadV3,
        thumbnail: body.thumbnailBase64, revisionToken: next(), lastSavedAt: new Date(++counter * 1000).toISOString() });
      return reply(200, { data: resource(design) });
    }

    const send = (async (url: string, init: RequestInit = {}) => {
      const parsed = new URL(url);
      const call: Call = { method: init.method ?? 'GET', path: parsed.pathname, query: parsed.searchParams, credentials: init.credentials,
        body: init.body ? JSON.parse(String(init.body)) : undefined };
      calls.push(call);
      const drop = controls.drop?.method === call.method ? controls.drop.when : null;
      if (drop === 'before') throw new TypeError('Failed to fetch');
      const response = await handle(call, init.headers as Record<string, string>);
      if (drop === 'after') throw new TypeError('Failed to fetch');
      return response;
    }) as typeof fetch;

    return { fetch: send, cookies, calls, controls, jar };
  }

  return {
    designs, sessions, accounts,
    browser,
    endAllSessions: () => sessions.clear(),
    verificationFor(email: string) {
      const row = accountByEmail(email.toLowerCase());
      if (!row) throw new Error(`unknown verification email ${email}`);
      return linkFor(row);
    },
  };
}
