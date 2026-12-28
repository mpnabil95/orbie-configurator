import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import type { AccountState } from '../application/accountController';
import type { CloudServices } from '../application/cloudPorts';
import { createCloudServices } from '../data/cloudServices';
import { createFakeCloudApi } from '../test/fakeCloudApi';
import { wp5Context as context } from '../test/wp5Reference';
import { AppRoutes } from './AppShell';
import AccountBanner from './components/account/AccountBanner';
import AccountMenu from './components/account/AccountMenu';
import { checkLogin, checkRegister, initials, returnPath } from './components/account/authFlow';
import { accountCopy } from './i18n/account';
import { LocaleProvider } from './i18n/LocaleProvider';
import Akun from './pages/Akun';
import Daftar from './pages/Daftar';
import Masuk from './pages/Masuk';
import { AccountContext, type AccountHandle } from './studio/accountContext';

const user = { id: 'nadia', name: 'Nadia Putri', email: 'nadia@contoh.com' };
const noSession = { mountGoogleButton: null, mayHaveSession: () => false } as unknown as CloudServices;

function account(patch: Partial<AccountState> = {}, cloud: CloudServices = noSession): AccountHandle {
  return {
    cloud, controller: {} as AccountHandle['controller'], signOut: () => {},
    state: { status: 'guest', user: null, busy: false, loginOpen: false, error: null, switched: false, ...patch },
    migration: { state: { phase: 'closed', count: 0, skipped: 0, rows: [], error: null },
      offer: () => {}, refresh: () => {}, start: () => {}, close: () => {} },
  };
}
const render = (node: React.ReactNode, path = '/') =>
  renderToStaticMarkup(<LocaleProvider><MemoryRouter initialEntries={[path]}>{node}</MemoryRouter></LocaleProvider>);
const site = (path: string, cloud: CloudServices | null) => render(<AppRoutes context={context} cloud={cloud} />, path);

it('answers 404 with a footer on every account address when no cloud is configured', () => {
  for (const path of ['/masuk', '/daftar', '/akun']) {
    const html = site(path, null);
    expect(html, path).toContain('Halaman ini belum ada di orbit.');
    expect(html, path).toContain('<footer');
    expect(html, path).not.toMatch(/data-account|data-auth-page/);
  }
});

it('shows guests the forms without a footer, and sends nothing', () => {
  const browser = createFakeCloudApi().browser();
  const cloud = createCloudServices({ VITE_API_BASE_URL: 'http://api.test' }, { fetch: browser.fetch, cookies: browser.cookies, hostname: '' });
  const login = site('/masuk', cloud);
  expect(login).toContain('data-auth-page="login"');
  expect(login).toMatch(/Masuk ke .*orbitmu\./);
  expect(login).toContain('Login Google belum dikonfigurasi');
  expect(login).not.toContain('<footer');
  const register = site('/daftar', cloud);
  expect(register).toContain('data-auth-page="register"');
  expect(register.match(/type="password"/g)).toHaveLength(2);
  expect(register).not.toContain('<footer');
  const settings = site('/akun', cloud);
  expect(settings).not.toContain('data-account-page');
  expect(settings).toContain('<footer');
  expect(browser.calls).toEqual([]);
});

it('waits for an earlier session instead of treating it as signed out', () => {
  const resuming = { ...noSession, mayHaveSession: () => true } as CloudServices;
  for (const handle of [account({ status: 'checking' }), account({}, resuming)]) {
    expect(render(<Akun account={handle} />)).toContain('data-account-page="checking"');
    const login = render(<Masuk account={handle} />);
    expect(login).toContain('Memeriksa akun…');
    expect(login).not.toContain('<form');
  }
  // The same cookie appears halfway through a login; the form must stay.
  expect(render(<Masuk account={account({ busy: true }, resuming)} />)).toContain('<form');
});

it('shows real account data and disables what the server cannot do yet', () => {
  const html = render(<Akun account={account({ status: 'signed-in', user })} />);
  expect(html).toContain('>NP<');
  expect(html).toContain('value="nadia@contoh.com"');
  expect(html).toMatch(/data-design-count="".*?>–</);
  expect(html).not.toMatch(/terverifikasi|terhubung/i);
  for (const label of ['Simpan perubahan', 'Batal', 'Ganti kata sandi']) {
    expect(html, label).toMatch(new RegExp(`<button[^>]*disabled=""[^>]*>${label}</button>`));
  }
  for (const input of html.match(/<input[^>]*>/g)!) expect(input).toMatch(/disabled=""|readOnly=""/);
  expect(html).toMatch(/<button(?![^>]*disabled="")[^>]*>Keluar<\/button>/);
});

it('explains an ended or unchecked session in place', () => {
  expect(render(<Akun account={account({ status: 'expired', user })} />)).toMatch(/role="alert".*Sesi login berakhir.*Masuk lagi/s);
  expect(render(<Akun account={account({ status: 'unreachable' })} />)).toMatch(/role="alert".*belum bisa diperiksa.*Coba lagi/s);
});

it('never tells a guest whose login failed that they are still signed in', () => {
  const failed = account({ error: 'login-invalid' });
  expect(render(<AccountBanner account={failed} />)).toBe('');
  expect(render(<Masuk account={failed} />)).toMatch(/role="alert".*Login gagal/s);
  expect(render(<Daftar account={account({ error: 'network' })} />)).toMatch(/role="alert".*tidak bisa dihubungi/s);
});

it('shows a session problem once on the account page, but keeps a failed sign-out visible', () => {
  const banner = (patch: Partial<AccountState>, path: string) => render(<AccountBanner account={account(patch)} />, path);
  expect(banner({ status: 'expired', user }, '/akun')).toBe('');
  expect(banner({ status: 'unreachable' }, '/akun')).toBe('');
  expect(banner({ status: 'expired', user }, '/studio')).toContain('Masuk lagi');
  expect(banner({ status: 'signed-in', user, error: 'network' }, '/akun')).toContain('Kamu masih masuk');
});

it('links the menu to the right page', () => {
  const menu = (patch: Partial<AccountState>) => render(<AccountContext value={account(patch)}><AccountMenu /></AccountContext>);
  expect(menu({})).toMatch(/<a[^>]*data-account="guest"[^>]*href="\/masuk"/);
  expect(menu({ status: 'unreachable' })).toMatch(/<a[^>]*data-account="unreachable"[^>]*href="\/masuk"/);
  expect(menu({ status: 'signed-in', user })).toMatch(/<a[^>]*data-account="signed-in"[^>]*href="\/akun"/);
  expect(menu({ status: 'expired', user })).toMatch(/<button[^>]*data-account="expired"/);
});

it('asks Google for a button only once the page is mounted', () => {
  const mountGoogleButton = vi.fn();
  const html = render(<Masuk account={account({}, { ...noSession, mountGoogleButton } as CloudServices)} />);
  expect(html).not.toContain('belum dikonfigurasi');
  expect(mountGoogleButton).not.toHaveBeenCalled();
});

it('returns only to pages of this app', () => {
  for (const from of ['/studio', '/desain-tersimpan?x=1', '/design/orb-1', '/']) expect(returnPath({ from })).toBe(from);
  for (const from of ['/masuk', '/daftar', '//evil.test', 'https://evil.test', '/tidak-ada', 'studio', 7, null]) {
    expect(returnPath({ from }), String(from)).toBe('/akun');
  }
  expect(returnPath(null)).toBe('/akun');
});

it('checks what is typed', () => {
  expect(checkLogin({ email: 'nadia@contoh', password: '' })).toEqual({ email: 'emailInvalid', password: 'passwordRequired' });
  expect(checkLogin({ email: ' nadia@contoh.com ', password: 'x' })).toEqual({});
  expect(checkRegister({ name: ' ', email: '', password: 'pendek', repeat: 'beda' }))
    .toEqual({ name: 'nameRequired', email: 'emailRequired', password: 'passwordShort', repeat: 'passwordMismatch' });
  expect(checkRegister({ name: 'N', email: 'n@c.id', password: 'dua belas ya', repeat: 'dua belas ya' })).toEqual({});
});

it('takes initials from the real name', () => {
  expect(initials(user)).toBe('NP');
  expect(initials({ name: 'Sari', email: '' })).toBe('S');
  expect(initials({ name: 'ana maria dewi', email: '' })).toBe('AD');
  expect(initials({ name: ' ', email: 'x@y.id' })).toBe('X');
});

it('keeps account copy in ID/EN parity', () => {
  const keys = (value: object): string[] => Object.entries(value).flatMap(([key, entry]) =>
    typeof entry === 'object' ? keys(entry).map(child => `${key}.${child}`) : [key]);
  expect(keys(accountCopy.en)).toEqual(keys(accountCopy.id));
});
