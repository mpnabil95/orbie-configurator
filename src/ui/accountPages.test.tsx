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
import { SubmitButton } from './components/account/AuthParts';
import { SlotPreview } from './components/saved/FolderCard';
import {
  checkLogin, checkPassword, checkProfile, checkRegister, initials, returnPath, verificationParams,
} from './components/account/authFlow';
import { accountCopy } from './i18n/account';
import { LocaleProvider } from './i18n/LocaleProvider';
import Akun from './pages/Akun';
import Daftar, { CheckEmail } from './pages/Daftar';
import Masuk, { LoginNotice } from './pages/Masuk';
import VerifikasiEmail, { InvalidLinkNotice } from './pages/VerifikasiEmail';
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
  for (const path of ['/masuk', '/daftar', '/verifikasi-email', '/akun']) {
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
  const verify = site('/verifikasi-email?id=1&hash=h&expires=2&signature=s', cloud);
  expect(verify).toContain('data-auth-page="verify"');
  expect(verify).not.toContain('<footer');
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

it('shows real account data, editable profile and the password-change card', () => {
  const full = { ...user, phoneWa: '0812 3456', emailVerified: true, googleLinked: false, hasPassword: true };
  const html = render(<Akun account={account({ status: 'signed-in', user: full })} />);
  expect(html).toContain('>NP<');
  expect(html).toContain('value="nadia@contoh.com"');
  expect(html).toContain('value="Nadia Putri"');
  expect(html).toContain('value="0812 3456"');
  expect(html).toContain('Email terverifikasi');
  expect(html).not.toContain('Google terhubung');
  expect(html).toMatch(/data-design-count="".*?>–</);
  for (const label of ['Simpan perubahan', 'Batal']) {
    expect(html, label).toMatch(new RegExp(`<button[^>]*disabled=""[^>]*>${label}</button>`));
  }
  expect(html).toMatch(/<button(?![^>]*disabled="")[^>]*>Ganti kata sandi<\/button>/);
  expect(html.match(/type="password"/g)).toHaveLength(3);
  expect(html).not.toContain('belum tersedia');
  expect(html).toMatch(/<button(?![^>]*disabled="")[^>]*>Keluar<\/button>/);
});

it('shows the Google password-creation card and both linked pills', () => {
  const google = { ...user, phoneWa: null, emailVerified: true, googleLinked: true, hasPassword: false };
  const html = render(<Akun account={account({ status: 'signed-in', user: google })} />);
  expect(html).toContain('Email terverifikasi');
  expect(html).toContain('Google terhubung');
  expect(html).toContain('Akun ini masuk lewat Google.');
  expect(html.match(/type="password"/g)).toHaveLength(2);
  expect(html).not.toContain('Kata sandi saat ini');
  expect(html).toMatch(/<button(?![^>]*disabled="")[^>]*>Buat kata sandi<\/button>/);
});

it('leaves the register page for the account page once signed in, and words a taken email', () => {
  const signedIn = account({ status: 'signed-in', user });
  const html = render(<Daftar account={signedIn} />, '/daftar');
  expect(html).not.toContain('data-auth-page="register"');
  expect(accountCopy.id.issues.emailTaken).toBe('Email ini sudah terdaftar. Coba masuk.');
  expect(accountCopy.en.issues.emailTaken).toBe('This email is already registered. Try signing in.');
});

it('shows the check-your-email state without saying whether the address is registered', () => {
  const html = render(<CheckEmail locale="id" email="nadia@contoh.com" secondsLeft={60} resending={false}
    sent={false} error={null} onResend={() => {}} />);
  expect(html).toContain('Cek emailmu');
  expect(html).toContain('nadia@contoh.com');
  expect(html).toContain('Tautan berlaku 60 menit.');
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Kirim ulang dalam 60 dtk<\/button>/);
  expect(html).toContain('href="/masuk"');
  expect(html).not.toMatch(/sudah terdaftar|belum terdaftar/i);
});

it('shows the login errors, including unverified with a resend button', () => {
  const notice = (error: string | null, byEmail: boolean) => render(<LoginNotice locale="id" byEmail={byEmail}
    error={error} resending={false} resent={false} onResend={() => {}} />);
  expect(notice('login-invalid', true)).toContain('Email atau kata sandi salah.');
  expect(notice('login-invalid', false)).toContain('Login gagal. Coba lagi.');
  const unverified = notice('email-not-verified', true);
  expect(unverified).toContain('Emailmu belum diverifikasi.');
  expect(unverified).toContain('Kirim ulang email verifikasi');
  expect(notice('rate-limited', true)).toContain('Terlalu banyak permintaan');
  expect(notice('network', true)).toContain('tidak bisa dihubungi');
});

it('renders the verification form only for a complete link, and the invalid state otherwise', () => {
  const complete = '/verifikasi-email?id=42&hash=abc&expires=99&signature=sig';
  const form = render(<VerifikasiEmail account={account()} />, complete);
  expect(form).toContain('data-auth-page="verify"');
  expect(form).toContain('name="password"');
  expect(form).toContain('Verifikasi email');
  for (const path of ['/verifikasi-email', '/verifikasi-email?id=42&hash=abc']) {
    const html = render(<VerifikasiEmail account={account()} />, path);
    expect(html, path).toContain('Tautan verifikasi tidak valid atau sudah kedaluwarsa.');
    expect(html, path).toContain('href="/daftar"');
    expect(html, path).not.toContain('name="password"');
  }
  expect(render(<InvalidLinkNotice />)).toContain('Daftar lagi');
  expect(verificationParams('?signature=s&expires=2&hash=h&id=1')).toEqual({ id: '1', hash: 'h', expires: '2', signature: 's' });
  expect(verificationParams('?id=1&hash=h&expires=2')).toBeNull();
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
  for (const from of ['/masuk', '/daftar', '/verifikasi-email?id=1', '//evil.test', 'https://evil.test', '/tidak-ada', 'studio', 7, null]) {
    expect(returnPath({ from }), String(from)).toBe('/akun');
  }
  expect(returnPath(null)).toBe('/akun');
});

it('checks what is typed', () => {
  expect(checkLogin({ email: 'nadia@contoh', password: '' })).toEqual({ email: 'emailInvalid', password: 'passwordRequired' });
  expect(checkLogin({ email: ' nadia@contoh.com ', password: 'x' })).toEqual({});
  expect(checkRegister({ name: ' ', email: '', password: 'pendek', repeat: 'beda' }))
    .toEqual({ name: 'nameRequired', email: 'emailRequired', password: 'passwordShort', repeat: 'passwordMismatch' });
  expect(checkRegister({ name: 'N', email: 'n@c.id', password: 'tujuh77', repeat: 'tujuh77' }))
    .toEqual({ password: 'passwordShort' });
  expect(checkRegister({ name: 'N', email: 'n@c.id', password: 'delapan8', repeat: 'delapan8' })).toEqual({});
  expect(accountCopy.id.issues.passwordShort).toBe('Minimal 8 karakter.');
  expect(accountCopy.en.issues.passwordShort).toBe('At least 8 characters.');
  expect(accountCopy.id.passwordHint).toBe('Minimal 8 karakter.');
  expect(accountCopy.en.passwordHint).toBe('At least 8 characters.');
  expect(checkProfile({ name: ' ', phoneWa: 'telepon' })).toEqual({ name: 'nameRequired', phoneWa: 'phoneInvalid' });
  expect(checkProfile({ name: 'Nadia', phoneWa: '+62 812-3456' })).toEqual({});
  expect(checkPassword({ currentPassword: '', password: 'pendek', repeat: 'beda' }, true))
    .toEqual({ currentPassword: 'currentRequired', password: 'passwordShort', repeat: 'passwordMismatch' });
  expect(checkPassword({ password: 'tujuh77', repeat: 'tujuh77' }, false)).toEqual({ password: 'passwordShort' });
  expect(checkPassword({ password: 'delapan8', repeat: 'delapan8' }, false)).toEqual({});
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

it('swings the small charm on a submit button only while busy', () => {
  expect(render(<SubmitButton busy>Masuk</SubmitButton>)).toContain('rakit-mini');
  expect(render(<SubmitButton busy={false}>Masuk</SubmitButton>)).not.toContain('rakit-mini');
});

it('shows the charm instead of the missing preview note while a slot loads', () => {
  const slot = (loading: boolean) => render(<SlotPreview thumbnail={null} loading={loading} label="Pratinjau tidak tersedia" alt="" />);
  expect(slot(true)).toContain('rakit-charm');
  expect(slot(true)).not.toContain('Pratinjau tidak tersedia');
  expect(slot(false)).toContain('Pratinjau tidak tersedia');
  expect(slot(false)).not.toContain('rakit-');
});
