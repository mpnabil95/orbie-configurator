import { expect, it, vi } from 'vitest';
import { createFakeCloudApi } from '../test/fakeCloudApi';
import { createApiClient } from './apiClient';

function setup() {
  const api = createFakeCloudApi();
  const browser = api.browser();
  const client = createApiClient({ baseUrl: 'http://api.test/', fetch: browser.fetch, cookies: browser.cookies, hostname: 'app.orbie.test' });
  return { api, browser, client };
}
const login = (client: ReturnType<typeof setup>['client']) => client.request('POST', '/auth/google', { id_token: 'sari' });

it('fetches a CSRF cookie before the first write and sends it decoded', async () => {
  const { browser, client } = setup();
  expect(client.mayHaveSession()).toBe(false);
  expect(await login(client)).toMatchObject({ ok: true });
  expect(browser.calls.map(call => call.path)).toEqual(['/sanctum/csrf-cookie', '/api/v1/auth/google']);
  expect(browser.calls.every(call => call.credentials === 'include')).toBe(true);
  expect(client.mayHaveSession()).toBe(true);
});

it('repeats a write refused with 419 exactly once', async () => {
  const { browser, client } = setup();
  await login(client);
  browser.jar.set('XSRF-TOKEN', 'stale');
  browser.calls.length = 0;
  expect((await client.request('POST', '/designs', { displayName: 'A' })).ok).toBe(true);
  expect(browser.calls.map(call => call.path)).toEqual(['/api/v1/designs', '/sanctum/csrf-cookie', '/api/v1/designs']);

  const always419 = vi.fn(async (url: string) => new Response(url.includes('csrf') ? null : '{}', { status: url.includes('csrf') ? 204 : 419 }));
  const blocked = createApiClient({ baseUrl: 'http://api.test', fetch: always419 as unknown as typeof fetch, cookies: browser.cookies, hostname: '' });
  expect(await blocked.request('POST', '/designs', {})).toMatchObject({ ok: false, status: 419 });
  expect(always419).toHaveBeenCalledTimes(3);
});

it('reports a lost session and forgets the cookie hint', async () => {
  const { api, client } = setup();
  await login(client);
  const lost = vi.fn();
  client.onSessionLost(lost);
  api.endAllSessions();
  expect(await client.request('PUT', '/designs/x', {})).toMatchObject({ ok: false, status: 401 });
  expect(lost).toHaveBeenCalledTimes(1);
  expect(client.mayHaveSession()).toBe(false);
});

it('keeps the error details of a refused request', async () => {
  const details = { fields: { email: ['invalid'] } };
  const client = createApiClient({
    baseUrl: 'http://api.test',
    fetch: (async (url: string) => new Response(url.includes('csrf') ? null
      : JSON.stringify({ error: { code: 'VALIDATION_FAILED', message: 'bad', details } }),
    { status: url.includes('csrf') ? 204 : 422 })) as typeof globalThis.fetch,
    cookies: { read: () => '', write: () => {} }, hostname: '',
  });
  expect(await client.request('POST', '/auth/register', {})).toMatchObject({ ok: false, code: 'VALIDATION_FAILED', details });
});

it('does not mistake a refused login for a lost session', async () => {
  const { client } = setup();
  const lost = vi.fn();
  client.onSessionLost(lost);
  expect(await client.request('POST', '/auth/google', { id_token: 'bad' })).toMatchObject({ status: 401, code: 'GOOGLE_TOKEN_INVALID' });
  expect(lost).not.toHaveBeenCalled();
});

it('never repeats a write whose answer was lost', async () => {
  const { api, browser, client } = setup();
  await login(client);
  browser.controls.drop = { method: 'POST', when: 'after' };
  expect(await client.request('POST', '/designs', { displayName: 'A' })).toMatchObject({ ok: false, status: 0 });
  expect(api.designs.size).toBe(1);
});

it('keeps anonymous requests free of cookies in both directions', async () => {
  const { browser, client } = setup();
  await client.request('GET', '/shared/orb-1', undefined, { anonymous: true });
  expect(browser.calls).toMatchObject([{ credentials: 'omit' }]);
  expect(client.mayHaveSession()).toBe(false);
});

it('clears the hint on this host and its parent domains', () => {
  const write = vi.fn();
  createApiClient({ baseUrl: '', cookies: { read: () => '', write }, hostname: 'app.orbie.test' }).forgetSession();
  expect(write.mock.calls.map(([cookie]) => cookie)).toEqual([
    'XSRF-TOKEN=; Max-Age=0; Path=/', 'XSRF-TOKEN=; Max-Age=0; Path=/; Domain=.app.orbie.test', 'XSRF-TOKEN=; Max-Age=0; Path=/; Domain=.orbie.test',
  ]);
});

it('adds the cache mode only to requests that ask for it', async () => {
  const send = vi.fn(async () => new Response('{}'));
  const client = createApiClient({ baseUrl: 'http://api.test', fetch: send as unknown as typeof fetch, cookies: { read: () => '', write: () => {} }, hostname: '' });
  await client.request('GET', '/designs');
  await client.request('GET', '/catalog/active', undefined, { anonymous: true, cache: 'no-cache', timeoutMs: 5 });
  const inits = (send.mock.calls as unknown as [string, RequestInit][]).map(call => call[1]);
  expect(Object.keys(inits[0]).sort()).toEqual(['body', 'credentials', 'headers', 'method', 'signal']);
  expect(inits[1]).toMatchObject({ cache: 'no-cache', credentials: 'omit' });
});
