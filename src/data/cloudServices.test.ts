import { afterEach, expect, it, vi } from 'vitest';
import type { SaveDraft } from '../persistence/designRepository';
import { createFakeCloudApi } from '../test/fakeCloudApi';
import { wp5Context } from '../test/wp5Reference';
import { createCloudServices } from './cloudServices';

const env = { VITE_API_BASE_URL: 'http://api.test' };
const png = 'data:image/png;base64,iVBORw0KGgo=';
const draft: SaveDraft = {
  payload: wp5Context.starter, displayName: ' Gold ', thumbnail: png, fallbackName: 'Tanpa nama',
  defaultNames: { 1: 'a', 2: 'b', 3: 'c', 4: 'd', 5: 'e' },
};

afterEach(() => vi.unstubAllGlobals());

async function setup(user = 'sari') {
  const api = createFakeCloudApi();
  const browser = api.browser();
  const cloud = createCloudServices(env, { fetch: browser.fetch, cookies: browser.cookies, hostname: 'localhost' })!;
  await cloud.signInWithGoogle(user);
  browser.calls.length = 0;
  return { api, browser, cloud, repository: cloud.repository };
}

it('is absent without an API address', () => {
  expect(createCloudServices({})).toBeNull();
  expect(createCloudServices({ VITE_API_BASE_URL: ' ' })).toBeNull();
});

it('touches neither network nor document until asked', () => {
  const fetch = vi.fn();
  const createElement = vi.fn();
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('document', { cookie: '', createElement });
  const cloud = createCloudServices({ ...env, VITE_GOOGLE_CLIENT_ID: 'id' })!;
  expect(cloud.mayHaveSession()).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
  expect(createElement).not.toHaveBeenCalled();
});

it('creates, lists, reads, updates and deletes by UUID', async () => {
  const { browser, repository } = await setup();
  const created = await repository.saveNew(draft);
  if (!created.ok) throw new Error(created.code);
  const { slotId, revisionToken } = created.value;
  expect(created.value).toMatchObject({ displayName: 'Gold', shareCode: null });
  expect(created.value.thumbnail).toMatch(/^https:/);
  expect(browser.calls[0].body).toEqual({ displayName: 'Gold', payloadV3: wp5Context.starter, thumbnailBase64: png });

  const updated = await repository.update(slotId, revisionToken, { ...draft, displayName: '', thumbnail: null });
  expect(updated).toMatchObject({ ok: true, value: { slotId, displayName: 'Tanpa nama', thumbnail: null } });
  expect(browser.calls[1].body).toMatchObject({ revisionToken, thumbnailBase64: null });
  expect(await repository.update(slotId, revisionToken, draft)).toEqual({ ok: false, code: 'conflict' });

  const read = await repository.read(slotId);
  expect(read).toMatchObject({ ok: true, value: { kind: 'occupied', payload: wp5Context.starter } });
  expect(await repository.delete({ slotId, expectedRevision: revisionToken })).toEqual({ ok: false, code: 'conflict' });
  expect((await repository.delete({ slotId, expectedRevision: updated.ok ? updated.value.revisionToken : '' })).ok).toBe(true);
  expect(await repository.read(slotId)).toEqual({ ok: true, value: { kind: 'empty', slotId } });
  expect(await repository.update(slotId, revisionToken, draft)).toEqual({ ok: false, code: 'gone' });
});

it('has no five-slot limit and refuses an unusable name before any request', async () => {
  const { browser, repository } = await setup();
  for (let n = 0; n < 7; n++) expect((await repository.saveNew(draft)).ok).toBe(true);
  const listed = await repository.list();
  expect(listed.ok && listed.value).toHaveLength(7);
  browser.calls.length = 0;
  expect(await repository.saveNew({ ...draft, displayName: ' ', fallbackName: undefined })).toEqual({ ok: false, code: 'invalid-input' });
  expect(browser.calls).toEqual([]);
});

it('keeps an image address stable across refreshes until it is about to expire', async () => {
  const { repository } = await setup();
  vi.useFakeTimers();
  try {
    await repository.saveNew(draft);
    const image = async () => {
      const result = await repository.list();
      const row = result.ok ? result.value[0] : null;
      return row?.kind === 'occupied' ? row.metadata.thumbnail : null;
    };
    const first = await image();
    expect(first).toMatch(/^https:/);
    expect(await image()).toBe(first);
    vi.advanceTimersByTime(51 * 60_000);
    expect(await image()).not.toBe(first);
  } finally { vi.useRealTimers(); }
});

it.each([
  [401, 'UNAUTHENTICATED', 'unauthenticated'], [422, 'BRIDGE_REQUIRED', 'rejected'], [413, 'PAYLOAD_TOO_LARGE', 'rejected'],
  [429, 'RATE_LIMITED', 'rate-limited'], [500, 'SERVER_ERROR', 'network'],
])('maps status %i to a notice the user can act on', async (status, code, expected) => {
  const fetch = (async () => new Response(JSON.stringify({ error: { code } }), { status })) as typeof globalThis.fetch;
  const cloud = createCloudServices(env, { fetch, cookies: { read: () => 'XSRF-TOKEN=a', write: () => {} }, hostname: '' })!;
  expect(await cloud.repository.list()).toEqual({ ok: false, code: expected });
});

it('treats an unreadable success answer as unreachable, never as an empty list', async () => {
  const fetch = (async () => new Response('<html>proxy</html>', { status: 200 })) as typeof globalThis.fetch;
  const cloud = createCloudServices(env, { fetch, cookies: { read: () => '', write: () => {} }, hostname: '' })!;
  expect(await cloud.repository.list()).toEqual({ ok: false, code: 'network' });
});

it('leaves no session hint behind after a refused login or a logout', async () => {
  const { cloud } = await setup();
  expect(cloud.mayHaveSession()).toBe(true);
  expect((await cloud.signOut()).ok).toBe(true);
  expect(cloud.mayHaveSession()).toBe(false);
  expect(await cloud.signInWithGoogle('bad')).toEqual({ ok: false, code: 'login-invalid' });
  expect(cloud.mayHaveSession()).toBe(false);
});

function guestCloud() {
  const api = createFakeCloudApi();
  const browser = api.browser();
  const cloud = createCloudServices(env, { fetch: browser.fetch, cookies: browser.cookies, hostname: 'localhost' })!;
  return { api, browser, cloud };
}

it('registers, verifies by signed path, logs in and updates the profile', async () => {
  const { api, browser, cloud } = guestCloud();
  const email = ' Nadia@Contoh.com ';
  expect(await cloud.register({
    name: ' Nadia Putri ', email: email.trim(), password: 'kata-sandi-123', passwordConfirmation: 'kata-sandi-123',
  })).toEqual({ ok: true, value: null });
  expect(browser.calls.map(call => call.path)).toContain('/api/v1/auth/register');
  expect(await cloud.signInWithEmail(email.trim(), 'kata-sandi-123')).toEqual({ ok: false, code: 'email-not-verified' });
  expect(cloud.mayHaveSession()).toBe(false);
  expect((await cloud.resendVerification(email.trim())).ok).toBe(true);

  const link = api.verificationFor(email.trim());
  browser.calls.length = 0;
  expect(await cloud.verifyEmail({ ...link, password: 'salah-salah-12' })).toEqual({ ok: false, code: 'login-invalid' });
  // The CSRF cookie was already fetched during registration.
  expect(browser.calls.map(call => call.path)).toEqual([
    `/api/v1/auth/email/verify/${link.id}/${link.hash}`,
  ]);
  expect((await cloud.verifyEmail({ ...link, signature: 'bad', password: 'kata-sandi-123' })))
    .toEqual({ ok: false, code: 'link-invalid' });
  expect((await cloud.verifyEmail({ ...link, password: 'kata-sandi-123' }))).toMatchObject({
    ok: true, value: { email: 'nadia@contoh.com', emailVerified: true, hasPassword: true, googleLinked: false },
  });

  expect(await cloud.updateProfile({ name: 'Nadia Baru', phoneWa: '+62 812-3456' })).toMatchObject({
    ok: true, value: { name: 'Nadia Baru', phoneWa: '+62 812-3456' },
  });
  expect(await cloud.updateProfile({ name: 'Nadia Baru', phoneWa: 'telepon' })).toEqual({
    ok: false, code: 'rejected', fields: ['phoneWa'],
  });
  expect(await cloud.changePassword({
    currentPassword: 'salah-total-123', password: 'baru-sekali-123', passwordConfirmation: 'baru-sekali-123',
  })).toEqual({ ok: false, code: 'rejected', fields: ['currentPassword'] });
  expect(await cloud.changePassword({
    currentPassword: 'kata-sandi-123', password: 'tujuh77', passwordConfirmation: 'tujuh77',
  })).toEqual({ ok: false, code: 'rejected', fields: ['password'] });
  expect((await cloud.changePassword({
    currentPassword: 'kata-sandi-123', password: 'delapan8', passwordConfirmation: 'delapan8',
  })).ok).toBe(true);
  expect(await cloud.changePassword({
    currentPassword: 'delapan8', password: 'baru-sekali-123', passwordConfirmation: 'baru-sekali-123',
  })).toMatchObject({ ok: true });
  await cloud.signOut();
  expect((await cloud.signInWithEmail(email.trim(), 'baru-sekali-123')).ok).toBe(true);
});

it('creates a password for a Google account and reports validation fields', async () => {
  const { cloud } = await setup('gita');
  expect(await cloud.me()).toMatchObject({
    ok: true, value: { googleLinked: true, hasPassword: false, emailVerified: true, phoneWa: null },
  });
  expect((await cloud.changePassword({ password: 'google-123456', passwordConfirmation: 'google-123456' })).ok).toBe(true);
  expect(await cloud.me()).toMatchObject({ ok: true, value: { hasPassword: true } });
  expect(await cloud.register({
    name: '', email: 'rusak', password: 'pendek', passwordConfirmation: 'beda',
  })).toEqual({ ok: false, code: 'rejected', fields: ['name', 'email', 'password', 'passwordConfirmation'] });
});

it('refuses a seven-character registration password on the password field and accepts eight', async () => {
  const { cloud } = guestCloud();
  expect(await cloud.register({
    name: 'Nadia', email: 'nadia@contoh.com', password: 'tujuh77', passwordConfirmation: 'tujuh77',
  })).toEqual({ ok: false, code: 'rejected', fields: ['password'] });
  expect(await cloud.register({
    name: 'Nadia', email: 'nadia@contoh.com', password: 'delapan8', passwordConfirmation: 'delapan8',
  })).toEqual({ ok: true, value: null });
});

it('returns the signed-in user when verification is switched off, and refuses a taken email', async () => {
  const api = createFakeCloudApi({ emailVerification: false });
  const browser = api.browser();
  const cloud = createCloudServices(env, { fetch: browser.fetch, cookies: browser.cookies, hostname: 'localhost' })!;
  expect(await cloud.register({
    name: 'Nadia Putri', email: 'nadia@contoh.com', password: 'kata-sandi-123', passwordConfirmation: 'kata-sandi-123',
  })).toMatchObject({ ok: true, value: { email: 'nadia@contoh.com', emailVerified: false, hasPassword: true } });
  expect(cloud.mayHaveSession()).toBe(true);
  expect(await cloud.register({
    name: 'Peniru', email: 'nadia@contoh.com', password: 'peniru-123456', passwordConfirmation: 'peniru-123456',
  })).toEqual({ ok: false, code: 'rejected', fields: ['email'] });
  expect(await cloud.me()).toMatchObject({ ok: true, value: { email: 'nadia@contoh.com', name: 'Nadia Putri' } });
  await cloud.signOut();
  expect((await cloud.signInWithEmail('nadia@contoh.com', 'kata-sandi-123')).ok).toBe(true);
});

it('reads the number of cloud designs, and never invents one', async () => {
  const { cloud } = await setup();
  expect(await cloud.designCount!()).toEqual({ ok: true, value: 0 });
  await cloud.signOut();
  expect(await cloud.designCount!()).toEqual({ ok: false, code: 'unauthenticated' });
  const fetch = (async () => Response.json({ user: { id: 'sari' } })) as typeof globalThis.fetch;
  const silent = createCloudServices(env, { fetch, cookies: { read: () => '', write: () => {} }, hostname: '' })!;
  expect(await silent.designCount!()).toEqual({ ok: false, code: 'network' });
});

it('shares, opens without credentials and revokes', async () => {
  const { browser, cloud, repository } = await setup();
  const created = await repository.saveNew(draft);
  const id = created.ok ? created.value.slotId : '';
  const code = await cloud.share(id);
  if (!code.ok) throw new Error(code.code);
  expect(await repository.read(id)).toMatchObject({ value: { metadata: { shareCode: code.value } } });
  expect(await cloud.shared(code.value)).toMatchObject({ ok: true, value: { displayName: 'Gold', payload: wp5Context.starter } });
  expect(browser.calls.at(-1)?.credentials).toBe('omit');
  expect((await cloud.unshare(id)).ok).toBe(true);
  expect(await cloud.shared(code.value)).toEqual({ ok: false, code: 'gone' });
  expect(await repository.read(id)).toMatchObject({ value: { metadata: { shareCode: null } } });
});

it('ignores import results for slots that were never sent', async () => {
  const design = { id: 'x', revisionToken: 'y' };
  const body = { imported: [{ localSlotId: 1, design }, { localSlotId: 2, design }, { localSlotId: 3 }], rejected: [{ localSlotId: 4 }] };
  const fetch = (async () => new Response(JSON.stringify(body))) as typeof globalThis.fetch;
  const cloud = createCloudServices(env, { fetch, cookies: { read: () => 'XSRF-TOKEN=a', write: () => {} }, hostname: '' })!;
  const item = { localRevisionToken: 't', displayName: 'a', payload: wp5Context.starter, thumbnail: null, lastSavedAt: '' };
  const report = await cloud.importLocal([{ ...item, localSlotId: 1 }, { ...item, localSlotId: 3 }]);
  expect(report).toEqual({ ok: true, value: { rejected: [],
    imported: [{ localSlotId: 1, alreadyImported: false, cloudId: 'x', revisionToken: 'y' }] } });
});
