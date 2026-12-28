import { expect, it, vi } from 'vitest';
import { createCloudServices } from '../data/cloudServices';
import type { DesignRepository } from '../persistence/designRepository';
import { createFakeCloudApi } from '../test/fakeCloudApi';
import { createAccountController } from './accountController';

const local = {} as DesignRepository;

function setup(api = createFakeCloudApi(), browser = api.browser()) {
  const cloud = createCloudServices({ VITE_API_BASE_URL: 'http://api.test' }, { fetch: browser.fetch, cookies: browser.cookies, hostname: '' })!;
  const studio = { useRepository: vi.fn() };
  const onSignedIn = vi.fn();
  const account = createAccountController(cloud, studio, local, onSignedIn);
  const signIn = (name: string) => account.signIn(() => cloud.signInWithGoogle(name));
  return { api, browser, cloud, studio, account, onSignedIn, signIn, state: account.getSnapshot };
}

it('makes no request for a guest', async () => {
  const { browser, account, studio, state } = setup();
  account.start();
  await account.verify();
  expect(browser.calls).toEqual([]);
  expect(studio.useRepository).not.toHaveBeenCalled();
  expect(state().status).toBe('guest');
});

it('signs in, offers migration once and saves to the cloud', async () => {
  const { account, cloud, studio, onSignedIn, signIn, state } = setup();
  account.openLogin();
  await signIn('sari');
  expect(state()).toMatchObject({ status: 'signed-in', loginOpen: false, user: { email: 'sari@example.com' } });
  expect(studio.useRepository).toHaveBeenCalledExactlyOnceWith(cloud.repository, { keepLink: false });
  expect(onSignedIn).toHaveBeenCalledTimes(1);
});

it('reports sign-in success and keeps validation fields with the refusal', async () => {
  const { account, cloud } = setup();
  account.openLogin();
  expect(await account.signIn(() => cloud.signInWithGoogle('sari'))).toBe(true);
  expect(account.getSnapshot().user).toMatchObject({ googleLinked: true, hasPassword: false });
  const refused = await account.signIn(() => Promise.resolve({
    ok: false, code: 'rejected', fields: ['email'],
  } as const));
  expect(refused).toBe(false);
  expect(account.getSnapshot()).toMatchObject({ error: 'rejected', fields: ['email'] });
  account.applyUser({ id: 'orang-lain', name: 'X', email: 'x@y.id' });
  expect(account.getSnapshot().user?.id).toBe('sari');
  account.dismiss();
  expect(account.getSnapshot().fields).toBeUndefined();
});

it('keeps the dialog open with the reason when login is refused', async () => {
  const { account, studio, signIn, state } = setup();
  account.openLogin();
  await signIn('bad');
  expect(state()).toMatchObject({ status: 'guest', loginOpen: true, error: 'login-invalid', busy: false });
  expect(studio.useRepository).not.toHaveBeenCalled();
});

it('resumes a session after a reload without offering migration', async () => {
  const first = setup();
  await first.signIn('sari');
  const reloaded = setup(first.api, first.browser);
  reloaded.account.start();
  await vi.waitFor(() => expect(reloaded.state().status).toBe('signed-in'));
  expect(reloaded.onSignedIn).not.toHaveBeenCalled();
});

it('falls back to browser slots when the session is dead or cannot be checked', async () => {
  const first = setup();
  await first.signIn('sari');
  first.browser.controls.drop = { method: 'GET', when: 'before' };
  const offline = setup(first.api, first.browser);
  offline.account.start();
  await vi.waitFor(() => expect(offline.state().status).toBe('unreachable'));
  expect(offline.studio.useRepository).not.toHaveBeenCalled();
  first.browser.controls.drop = null;
  first.api.endAllSessions();
  await offline.account.resume();
  expect(offline.state().status).toBe('guest');
  expect(offline.cloud.mayHaveSession()).toBe(false);
});

it('marks the session expired and keeps the link only for the same account', async () => {
  const { api, account, cloud, studio, onSignedIn, signIn, state } = setup();
  account.start();
  await signIn('sari');
  api.endAllSessions();
  await cloud.repository.list();
  expect(state()).toMatchObject({ status: 'expired', user: { id: 'sari' } });
  await signIn('sari');
  expect(studio.useRepository).toHaveBeenLastCalledWith(cloud.repository, { keepLink: true });
  expect(onSignedIn).toHaveBeenCalledTimes(1);

  api.endAllSessions();
  await cloud.repository.list();
  await signIn('budi');
  expect(studio.useRepository).toHaveBeenLastCalledWith(cloud.repository, { keepLink: false });
  expect(onSignedIn).toHaveBeenCalledTimes(2);
});

it('notices when another tab switched the account', async () => {
  const one = setup();
  one.account.start();
  await one.signIn('sari');
  const two = setup(one.api, one.browser);
  await two.signIn('budi');
  await one.account.verify();
  expect(one.state()).toMatchObject({ status: 'signed-in', user: { id: 'budi' }, switched: true });
  expect(one.studio.useRepository).toHaveBeenLastCalledWith(one.cloud.repository, { keepLink: false });
});

it('leaves everything alone when the check finds the same account', async () => {
  const { account, studio, signIn } = setup();
  await signIn('sari');
  await account.verify();
  expect(studio.useRepository).toHaveBeenCalledTimes(1);
});

it('returns to browser slots on sign-out, but not when the server did not confirm', async () => {
  const { browser, account, studio, signIn, state } = setup();
  await signIn('sari');
  browser.controls.drop = { method: 'POST', when: 'before' };
  expect(await account.signOut()).toBe(false);
  expect(state()).toMatchObject({ status: 'signed-in', error: 'network' });
  browser.controls.drop = null;
  expect(await account.signOut()).toBe(true);
  expect(state()).toMatchObject({ status: 'guest', user: null });
  expect(studio.useRepository).toHaveBeenLastCalledWith(local);
});
