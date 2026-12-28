import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import type { AccountState } from '../application/accountController';
import type { CloudServices } from '../application/cloudPorts';
import type { MigrationState } from '../application/localMigration';
import type { StudioPersistenceController } from '../application/studioPersistenceController';
import { createCloudServices } from '../data/cloudServices';
import { createFakeCloudApi } from '../test/fakeCloudApi';
import { wp5Context as context } from '../test/wp5Reference';
import { AppRoutes } from './AppShell';
import AccountBanner from './components/account/AccountBanner';
import AccountMenu from './components/account/AccountMenu';
import LoginDialog from './components/account/LoginDialog';
import MigrationDialog from './components/account/MigrationDialog';
import CloudDesigns from './components/saved/CloudDesigns';
import PersistenceDialogs from './components/saved/PersistenceDialogs';
import { getCopy } from './i18n';
import { cloudCopy } from './i18n/cloud';
import { LocaleProvider } from './i18n/LocaleProvider';
import { AccountContext, type AccountHandle } from './studio/accountContext';
import DesainBersama, { SharedDesignView, toSharedState } from './pages/DesainBersama';
import type { StudioControllerHandle } from './studio/useStudioController';

const user = { id: 'sari', name: 'Sari', email: 'sari@example.com' };
const cloud = { mountGoogleButton: null } as CloudServices;

function account(patch: Partial<AccountState>, services: CloudServices = cloud, migration: Partial<MigrationState> = {}): AccountHandle {
  return {
    cloud: services, controller: {} as AccountHandle['controller'], signOut: () => {},
    state: { status: 'guest', user: null, busy: false, loginOpen: false, error: null, switched: false, ...patch },
    migration: { state: { phase: 'closed', count: 0, skipped: 0, rows: [], error: null, ...migration },
      offer: () => {}, refresh: () => {}, start: () => {}, close: () => {} },
  };
}
const render = (node: React.ReactNode) => renderToStaticMarkup(<LocaleProvider><MemoryRouter>{node}</MemoryRouter></LocaleProvider>);
const menu = (handle: AccountHandle | null) => render(<AccountContext value={handle}><AccountMenu /></AccountContext>);

it('renders every guest page without account controls when no cloud is configured', () => {
  for (const path of ['/', '/studio', '/katalog', '/desain-tersimpan']) {
    const html = renderToStaticMarkup(<LocaleProvider><MemoryRouter initialEntries={[path]}><AppRoutes context={context} /></MemoryRouter></LocaleProvider>);
    expect(html, path).not.toMatch(/data-account|data-dev-login|login-title/);
  }
});

it('mentions cloud saving in the FAQ only where it exists', () => {
  const home = (services: CloudServices | null) => renderToStaticMarkup(<LocaleProvider><MemoryRouter>
    <AppRoutes context={context} cloud={services} /></MemoryRouter></LocaleProvider>);
  const services = createCloudServices({ VITE_API_BASE_URL: 'http://api.test' }, { hostname: '', cookies: { read: () => '', write: () => {} } });
  const sections = (html: string) => [
    html.slice(html.indexOf('id="faq"'), html.indexOf('</section>', html.indexOf('id="faq"'))),
    html.slice(html.indexOf('<footer class="footer-shell"')),
  ];
  for (const section of sections(home(null))) {
    expect(section).toMatch(/lima slot/i);
    expect(section).not.toContain('tautan berbagi');
  }
  for (const section of sections(home(services))) {
    expect(section).toMatch(/lima slot/i);
    expect(section).toContain('cloud');
    expect(section).toContain('tautan berbagi');
  }
});

it('adds only a sign-in button for guests and sends nothing', () => {
  const browser = createFakeCloudApi().browser();
  const services = createCloudServices({ VITE_API_BASE_URL: 'http://api.test' }, { fetch: browser.fetch, cookies: browser.cookies, hostname: '' });
  const html = renderToStaticMarkup(<LocaleProvider><MemoryRouter initialEntries={['/desain-tersimpan']}>
    <AppRoutes context={context} cloud={services} /></MemoryRouter></LocaleProvider>);
  expect(html).toContain('data-account="guest"');
  expect(html).toContain(getCopy().savedPage.accountHint);
  expect(html.match(/data-slot-status="loading"/g)).toHaveLength(5);
  expect(browser.calls).toEqual([]);
});

it('shows the account state in the menu', () => {
  expect(menu(null)).toBe('');
  expect(menu(account({}))).toContain('>Masuk<');
  expect(menu(account({ status: 'checking' }))).toContain('disabled=""');
  expect(menu(account({ status: 'signed-in', user }))).toContain('Akun saya');
  expect(menu(account({ status: 'expired', user }))).toContain('Masuk lagi');
});

it('offers a way forward for every account problem', () => {
  const banner = (patch: Partial<AccountState>) => render(<AccountBanner account={account(patch)} />);
  expect(banner({ status: 'signed-in', user })).toBe('');
  expect(banner({ status: 'expired', user })).toMatch(/Draf Studio tetap ada.*Masuk lagi.*Lanjut sebagai tamu/s);
  expect(banner({ status: 'expired', user, loginOpen: true })).toBe('');
  expect(banner({ status: 'unreachable' })).toContain('Coba lagi');
  expect(banner({ status: 'signed-in', user, error: 'network' })).toContain('Kamu masih masuk');
  expect(banner({ status: 'signed-in', user, switched: true })).toContain('Sekarang masuk sebagai Sari');
});

it('explains a missing Google configuration and a refused login', () => {
  const html = render(<LoginDialog account={account({ loginOpen: true, error: 'account-conflict' })} />);
  expect(html).toContain('Login Google belum dikonfigurasi');
  expect(html).toContain('sudah tertaut ke akun Google lain');
  expect(html).not.toContain('data-dev-login');
  const withPassword = render(<LoginDialog account={account({ loginOpen: true }, { ...cloud, signInWithPassword: vi.fn() })} />);
  if (import.meta.env.DEV) expect(withPassword).toContain('data-dev-login');
  else expect(withPassword).not.toContain('data-dev-login');
});

it('offers loading or a new design on conflict, and no overwrite', () => {
  const studio = {
    session: { dialog: { kind: 'conflict', target: { slotId: 'x', expectedRevision: 'y' }, lastSavedAt: new Date(0).toISOString() },
      busy: false, slots: [], remote: true, displayName: 'Draf' },
    controller: {} as StudioPersistenceController, derived: {},
  } as unknown as StudioControllerHandle;
  const html = render(<PersistenceDialogs studio={studio} options={{ defaultNames: {} as never, capture: async () => null }} onComplete={async () => {}} />);
  expect(html).toContain('data-conflict');
  expect(html.match(/<button/g)).toHaveLength(3);
  for (const label of ['Batal', 'Muat versi cloud', 'Simpan sebagai desain baru']) expect(html).toContain(label);
  expect(html).not.toContain('Timpa');
});

it('shows the migration offer and the result of every slot', () => {
  const dialog = (migration: Partial<MigrationState>) => render(<MigrationDialog account={account({ status: 'signed-in', user }, cloud, migration)} />);
  expect(dialog({ count: 2 })).not.toContain('Pindahkan');
  const offer = dialog({ phase: 'offer', count: 2, skipped: 1 });
  expect(offer).toMatch(/2 desain tersimpan.*1 slot rusak.*Pindahkan ke Cloud.*Biarkan di Browser/s);
  expect(dialog({ phase: 'running', count: 2 }).match(/disabled=""/g)).toHaveLength(2);
  const row = (slotId: 1 | 2, result: 'moved' | 'rejected' | 'failed') => ({ slotId, name: `Lokal ${slotId}`, result });
  const partial = dialog({ phase: 'done', rows: [row(1, 'moved'), row(2, 'rejected')] });
  expect(partial).toMatch(/Lokal 1.*Dipindahkan.*Lokal 2.*tetap di browser/s);
  expect(partial).not.toContain('Coba lagi');
  expect(dialog({ phase: 'done', error: 'network', rows: [row(1, 'failed')] })).toContain('>Coba lagi<');
});

function cloudPage(session: object, migration: Partial<MigrationState> = {}) {
  const studio = { session: { busy: false, dialog: null, loadError: false, notice: null, remote: true, ...session }, controller: {} } as unknown as StudioControllerHandle;
  return render(<CloudDesigns studio={studio} account={account({ status: 'signed-in', user }, cloud, migration)} catalog={context.catalog} onOpen={() => {}} />);
}

it('lists any number of cloud designs with sharing controls', () => {
  const row = (n: number, shareCode: string | null) => ({ kind: 'occupied', slotId: `id-${n}`, price: 8180, design: context.starter,
    metadata: { slotId: `id-${n}`, displayName: `Desain ${n}`, thumbnail: 'https://r2.example/x', lastSavedAt: new Date(0).toISOString(), revisionToken: 'r', shareCode } });
  const html = cloudPage({ slots: [...[1, 2, 3, 4, 5, 6].map(n => row(n, null)), row(7, 'orb-7'),
    { kind: 'incompatible', slotId: 'id-8', target: { slotId: 'id-8', expectedRevision: 'r' } }] });
  expect(html.match(/data-cloud-design="occupied"/g)).toHaveLength(7);
  expect(html).toContain('vault-heart-lock.webp');
  expect(html).toContain('vault-star-carabiner.webp');
  expect(html).toContain('vault-holo-disc.webp');
  expect(html).not.toContain('vault-chrome-plus.webp');
  expect(html.match(/>Bagikan</g)).toHaveLength(6);
  expect(html.match(/>Cabut tautan</g)).toHaveLength(1);
  expect(html.match(/data-order-trigger/g)).toHaveLength(7);
  expect(html).not.toContain('/ 5');
  const invalidStart = html.indexOf('data-cloud-design="incompatible"');
  expect(invalidStart).toBeGreaterThan(-1);
  const invalidCard = html.slice(invalidStart, html.indexOf('</li>', invalidStart));
  expect(invalidCard).not.toMatch(/Bagikan|data-order-trigger|aria-label="Buka|data-empty-slot-link/);
  expect(invalidCard).toContain('aria-label="Hapus');
});

it('offers migration on the cloud list only when usable browser designs exist', () => {
  const empty = cloudPage({ slots: [] }, { skipped: 2 });
  expect(empty).not.toContain('data-local-designs');
  expect(empty).not.toContain('data-vault-capacity');
  expect(empty).not.toContain('vault-star-carabiner.webp');
  expect(empty).toContain('Bagikan lewat tautan');
  const available = cloudPage({ slots: [] }, { count: 2, skipped: 1 });
  expect(available).toContain('data-local-designs');
  expect(available).toContain('Ada 2 desain di browser ini');
  expect(available).toContain('Pindahkan ke Cloud');
});

it('tells loading, empty and failed lists apart', () => {
  expect(cloudPage({ slots: null })).toContain('Memuat desain');
  expect(cloudPage({ slots: [] })).toContain('Belum ada desain di cloud');
  const failed = cloudPage({ slots: null, loadError: true, notice: 'network' });
  expect(failed).toContain('Coba lagi');
  expect(failed).not.toContain('Memuat desain');
});

const shared = (payload: unknown, displayName = 'Desain Sari') =>
  toSharedState({ ok: true, value: { displayName, payload, lastSavedAt: '' } }, context);
const sharedView = (state: ReturnType<typeof toSharedState>) =>
  render(<SharedDesignView state={state} context={context} onRetry={() => {}} onCopy={() => {}} />);

it('shows a shared design read-only with its parts and total', () => {
  const html = sharedView(shared(context.starter, '<b>Sari</b>'));
  expect(html).toContain('&lt;b&gt;Sari&lt;/b&gt;');
  expect(html).toContain('data-scene-viewport');
  expect(html).toContain('Rp 8.180');
  expect(html).toContain('Salin &amp; Edit di Studio');
  expect(html.match(/data-bom-line/g)!.length).toBeGreaterThan(2);
  expect(html.match(/<button/g)).toHaveLength(3);
  expect(html).not.toMatch(/<select|<input|<textarea/);
});

it('never renders a payload the domain guard refuses', () => {
  for (const payload of [null, {}, { ...context.starter, catalogVersion: '9.9.9' }, { ...context.starter, attachments: [] }, { ...context.starter, extra: 1 }]) {
    const state = shared(payload);
    expect(state).toEqual({ kind: 'incompatible' });
    const html = sharedView(state);
    expect(html).toContain('tidak cocok');
    expect(html).not.toMatch(/data-scene-viewport|Desain Sari|Salin/);
  }
});

it('tells a revoked link from a connection problem', () => {
  const gone = sharedView(toSharedState({ ok: false, code: 'gone' }, context));
  expect(gone).toContain('sudah dicabut');
  expect(gone).not.toContain('Coba lagi');
  expect(sharedView(toSharedState({ ok: false, code: 'network' }, context))).toContain('Coba lagi');
});

it('answers the public route with and without a configured cloud', () => {
  const route = (services: CloudServices | null) => renderToStaticMarkup(<LocaleProvider><MemoryRouter initialEntries={['/design/orb-1']}><Routes>
    <Route path="/design/:shareCode" element={<DesainBersama context={context} cloud={services} onCopy={() => {}} />} /></Routes></MemoryRouter></LocaleProvider>);
  expect(route(null)).toContain('data-shared-design="unavailable"');
  expect(route(cloud)).toContain('data-shared-design="loading"');
});

it('keeps cloud copy in ID/EN parity', () => {
  const keys = (value: object): string[] => Object.entries(value).flatMap(([key, entry]) =>
    typeof entry === 'object' ? keys(entry).map(child => `${key}.${child}`) : [key]);
  expect(keys(cloudCopy.en)).toEqual(keys(cloudCopy.id));
});
