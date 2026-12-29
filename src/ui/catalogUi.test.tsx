import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { App } from '../app/App';
import type { ReadyCatalog } from '../application/catalogStore';
import { decodeCatalog } from '../data/catalogSource';
import type { SemanticDesignState } from '../domain/semanticState';
import { catalogBody, editedCatalog, type CatalogBody } from '../test/catalogApi';
import { wp5Context } from '../test/wp5Reference';
import { AppRoutes } from './AppShell';
import CatalogLoading from './catalog/CatalogLoading';
import CatalogProvider from './catalog/CatalogProvider';
import { formatCatalogMaterial } from './components/catalog/catalogView';
import CatalogInspectDialog from './components/catalog/CatalogInspectDialog';
import * as photoRegistry from './components/catalog/catalogPhotoRegistry';
import LicheraInspectDialog from './components/catalog/LicheraInspectDialog';
import { LICHERA_DESIGNS, resinPhotos, resolvePublicCatalogPhotos } from './components/catalog/catalogPhotoRegistry';
import OrderSummaryDialog from './components/order/OrderSummaryDialog';
import { formatSimulatedIdr } from './format/display';
import { LocaleProvider } from './i18n/LocaleProvider';
import { SharedDesignView } from './pages/DesainBersama';

function fromApi(body: CatalogBody = catalogBody()): ReadyCatalog {
  const { context, availability } = decodeCatalog(body);
  return { phase: 'ready', origin: 'api', context, sceneContext: context, availability, staleSince: null, canOrder: true };
}
const fallback: ReadyCatalog = {
  phase: 'ready', origin: 'fallback', context: wp5Context, sceneContext: wp5Context, availability: null, staleSince: null, canOrder: false,
};

function provide(catalog: ReadyCatalog, children: React.ReactNode) {
  return renderToStaticMarkup(
    <LocaleProvider><MemoryRouter initialEntries={['/']}>
      <CatalogProvider catalog={catalog} refresh={async () => true}>{children}</CatalogProvider>
    </MemoryRouter></LocaleProvider>,
  );
}
const page = (path: string, catalog: ReadyCatalog) => renderToStaticMarkup(
  <LocaleProvider><MemoryRouter initialEntries={[path]}>
    <CatalogProvider catalog={catalog} refresh={async () => true}><AppRoutes context={catalog.context} /></CatalogProvider>
  </MemoryRouter></LocaleProvider>,
);
const order = (catalog: ReadyCatalog, design: SemanticDesignState = catalog.context.starter) => provide(catalog,
  <OrderSummaryDialog open designState={design} catalog={catalog.context.catalog} displayName="" onClose={() => {}}
    pngSource={{ kind: 'stored', thumbnail: null }} returnFocusTo={createRef<HTMLElement>()} />);

it('shows server names and prices everywhere and no bundled price', () => {
  const body = editedCatalog(data => data.manifest.products.forEach((product, index) => {
    Object.assign(product, { unitPriceIdr: 71_001 + index, nameId: `Produk Baru ${index}`, nameEn: `New Product ${index}` });
  }));
  const catalog = fromApi(body);
  const { products, productById } = catalog.context.catalog;
  const total = catalog.context.starter.instances.reduce((sum, { productId }) => sum + productById[productId].unitPriceIdr, 0);
  const bundled = new Set([...wp5Context.catalog.products.map(product => product.unitPriceIdr), wp5Context.starterSimulatedPriceIdr]
    .map(formatSimulatedIdr));
  const pages = { home: page('/', catalog), catalog: page('/katalog', catalog), studio: page('/studio', catalog), order: order(catalog) };
  for (const [name, html] of Object.entries(pages)) {
    expect(html, name).toContain('Produk Baru');
    for (const price of bundled) expect(html, `${name} ${price}`).not.toMatch(new RegExp(`${price.replace('.', '\\.')}(?![\\d.])`));
    for (const { nameId } of wp5Context.catalog.products) expect(html, name).not.toContain(`>${nameId}<`);
  }
  for (const product of products.filter(p => !p.series || p.id === 'charm-lichera-letter-a')) {
    expect(pages.catalog).toContain(formatSimulatedIdr(product.unitPriceIdr));
  }
  for (const html of [pages.home, pages.studio, pages.order]) expect(html).toContain(formatSimulatedIdr(total));
  // Step 1 and the connector guide used to name the products themselves.
  expect(pages.home).not.toContain('Lobster Clasp');
  expect(pages.catalog).not.toContain('Flat Split Ring');
});

it('shows a loading message for customers before the first answer', () => {
  const html = renderToStaticMarkup(<App />);
  expect(html).toContain('data-catalog-loading');
  expect(html).not.toContain('ENGINEERING');
});

it.each(['/', '/katalog', '/studio', '/desain-tersimpan'])('explains temporary data on %s and shows no stock', path => {
  const html = page(path, fallback);
  expect(html).toContain('data-catalog-notice="fallback"');
  expect(html).toContain('Anda melihat data sementara');
  expect(html).toContain('Coba lagi');
  expect(html).not.toContain('data-stock=');
  expect(page(path, fromApi())).not.toContain('data-catalog-notice');
});

it('says when the shown server data was last confirmed', () => {
  const html = page('/katalog', { ...fromApi(), canOrder: false, staleSince: new Date(2026, 11, 25, 10, 5).getTime() });
  expect(html).toContain('Koneksi terputus. Data terakhir diperbarui pukul 10.05.');
});

it('never offers WhatsApp or the summary text before prices are confirmed', () => {
  for (const catalog of [fallback, fromApi()]) {
    const html = order(catalog);
    expect(html).toContain('data-order-readiness="checking"');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Order via WhatsApp<\/button>/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Salin Ringkasan<\/button>/);
  }
});

it('hides archived products and colors from new choices and updates the counts', () => {
  const catalog = fromApi(editedCatalog(data => {
    data.products['base-01-star-ring'].status = 'archived';
    data.products['base-04-lobster-clasp'].status = 'archived';
    data.products['base-02-round-spring-ring'].archivedColorIds = ['pink'];
  }));
  const list = page('/katalog', catalog);
  expect(list).not.toContain('data-selectable-card="base-01-star-ring"');
  expect(list).toContain('39 komponen');
  const card = (html: string) => html.split('data-selectable-card="base-02-round-spring-ring"')[1].split('</article>')[0];
  expect(card(page('/katalog', fromApi()))).toContain('data-color-id="pink"');
  expect(card(list)).not.toContain('data-color-id="pink"');
  const studio = page('/studio', catalog);
  expect(studio).not.toContain('data-product-card="base-01-star-ring"');
  expect(studio).toContain('data-product-card="base-02-round-spring-ring"');
  const home = page('/', catalog);
  expect(home).toContain('data-catalog-count="39"');
  const cards = home.split('id="harga"')[1].split('pricing-receipt-stack')[0];
  expect(cards).toContain('Base Ring Kait Bulat');
  expect(cards).not.toContain('Base Ring Bintang');
});

it('still opens a design with archived parts and names them, but does not let it be ordered', () => {
  const catalog = fromApi(editedCatalog(data => {
    data.products['base-04-lobster-clasp'].status = 'archived';
    data.products['connector-02-figure-8'].archivedColorIds = ['gold'];
  }));
  expect(page('/studio', catalog)).toContain('Tidak lagi dijual: Lobster Clasp, Figure-8 (Gold).');
  const shared = provide(catalog, <SharedDesignView context={catalog.context} onRetry={() => {}} onCopy={() => {}}
    state={{ kind: 'ready', name: 'Lama', design: catalog.context.starter }} />);
  expect(shared).toContain('data-shared-design="ready"');
  expect(shared).toContain('Tidak lagi dijual: Lobster Clasp');
  const dialog = order(catalog);
  expect(dialog).toContain('Komponen ini tidak lagi dijual: Lobster Clasp, Figure-8 (Gold).');
  expect(dialog).toMatch(/<button[^>]*disabled=""[^>]*>Order via WhatsApp<\/button>/);
});

it('keeps an archived color visible where the design uses it', () => {
  const color = wp5Context.starter.instances[0].colorId;
  const catalog = fromApi(editedCatalog(data => { data.products['base-04-lobster-clasp'].archivedColorIds = [color]; }));
  expect(page('/studio', catalog)).toContain(`data-color-id="${color}" aria-pressed="true"`);
});

it('shows stock on catalog cards and in the Studio picker', () => {
  const catalog = fromApi(editedCatalog(data => {
    data.products['base-01-star-ring'].stockQty = 7;
    data.products['base-02-round-spring-ring'].stockQty = 0;
    Object.assign(data.products['base-03-heart-carabiner'], { fulfillmentType: 'preorder_resin', stockQty: 0, poLeadTimeDays: 14 });
  }));
  for (const html of [page('/katalog', catalog), page('/studio', catalog)]) {
    expect(html).toContain('Stok: 7');
    expect(html.match(/Stok habis/g)).toHaveLength(1);
    expect(html).toContain('Pre-order 14 hari');
    expect(html.match(/data-stock=/g)).toHaveLength(3);
  }
});

it('warns about a quantity above the stock in the dialog and in the message', () => {
  const html = order(fromApi(editedCatalog(data => { data.products['base-04-lobster-clasp'].stockQty = 0; })));
  expect(html).toContain('data-stock-shortage');
  expect(html).toContain('Jumlah melebihi stok: Lobster Clasp (butuh 1, stok 0).');
  expect(html).toContain('STOK PERLU DIKONFIRMASI: Lobster Clasp (butuh 1, stok 0)');
});


it('counts available artisan motifs and letters and uses the lowest live resin price', () => {
  const live = fromApi(editedCatalog((data, product) => {
    data.products['charm-lichera-letter-w'].status = 'archived';
    for (const letter of 'abcdefghijklmnopqrstuvwxyz') product(`charm-lichera-letter-${letter}`).unitPriceIdr = letter === 'a' ? 12700 : 6200;
  }));
  const html = page('/katalog#charm', live);
  expect(html).not.toMatch(/data-lichera-card|data-lichera-letter=|Charm Inisial Resin A–Z/);
  expect(html).toContain('11 Motif Artisan · Tersedia 25 Huruf · Mulai Rp 6.200');
  expect(html).toMatch(/href="\/studio"[^>]*>.*Coba 25 Huruf di Studio 3D ↗/);
});

it('shows each LICHÉRA design with the live price, lead time and letters on sale', () => {
  const live = fromApi(editedCatalog((data, product) => {
    data.products['charm-lichera-letter-w'].status = 'archived';
    Object.assign(data.products['charm-lichera-letter-g'], { fulfillmentType: 'preorder_resin', poLeadTimeDays: 23 });
    product('charm-lichera-letter-g').unitPriceIdr = 12700;
    data.products['charm-lichera-letter-x'].archivedColorIds = ['lichera-frozen'];
    for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
      const entry = data.products[`charm-lichera-letter-${letter}`];
      entry.archivedColorIds = [...entry.archivedColorIds, 'lichera-mystic-veil'];
    }
  }));
  const html = page('/katalog#charm', live);
  const card = (slug: string) => html.split(`data-lichera-design="${slug}"`)[1].split('</article>')[0];
  expect(card('dark-galaxy')).toContain('Rp 12.700');
  // Its cover letter X is off sale, so another photographed letter opens the card.
  expect(card('frozen')).toContain('alt="Foto charm Frozen huruf N"');
  // Off sale in every letter.
  expect(html).not.toContain('data-lichera-design="mystic-veil"');
  expect(html).not.toContain('data-lichera-design="blank"');
  expect(card('jasmine-lumire')).toContain('Jasmine Lumire');

  const inspect = (slug: string) => {
    const design = LICHERA_DESIGNS.find(entry => entry.slug === slug)!;
    const letters = live.context.catalog.products.filter(product => product.series && product.id !== 'charm-lichera-letter-w');
    return provide(live, <LicheraInspectDialog catalog={live.context.catalog} offered={{ design, letters }}
      onClose={() => {}} />);
  };
  const shown = page('/katalog', fromApi());
  expect([...shown.matchAll(/data-lichera-design="([^"]+)"/g)].map(match => match[1])).toEqual([
    'black-forest', 'broken-crystal', 'dark-galaxy', 'dreamy-cloud', 'frozen',
    'golden-crystal', 'golden-flower', 'jasmine-lumire', 'mystic-smoke', 'mystic-veil', 'violet-allure',
  ]);
  // Cards defer 3D and the gallery to the inspector.
  const compact = shown.split('data-lichera-design="dark-galaxy"')[1].split('</article>')[0];
  expect(compact).toContain('Rincian<span class="sr-only"> Dark Galaxy</span>');
  for (const inside of ['Tampilkan 3D', 'Tambah di Studio', 'type="range"']) expect(compact).not.toContain(inside);

  const popup = inspect('dark-galaxy');
  for (const part of ['Rp 12.700', 'Pre-order 23 hari', 'Tampilkan 3D', 'alt="Foto charm Dark Galaxy huruf G"', 'Material: Resin']) {
    expect(popup).toContain(part);
  }
  for (const gone of ['Tambah di Studio', 'type="range"', 'data-anatomy-preview', 'Geser untuk memutar 360°']) expect(popup).not.toContain(gone);
  const jasmine = inspect('jasmine-lumire');
  expect(jasmine).toContain('Jasmine Lumire');
  expect(jasmine).toContain('data-photo-pending');
  expect(jasmine).toContain('Tampilkan 3D');
  expect(jasmine).not.toContain('Geser untuk memutar 360°');
  expect(jasmine).not.toContain('Tampilkan Foto');
});

it('keeps the cover and gallery order while filtering unavailable resin letters', () => {
  const dark = resinPhotos('lichera-dark-galaxy', [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']);
  expect(dark[0].letter).toBe('G');
  expect(dark.flatMap(photo => photo.letter ?? []).join('')).toBe('GCINOSUXY');
  expect(resinPhotos('lichera-frozen', ['N'])[0].letter).toBe('N');
  expect(resinPhotos('lichera-jasmine-lumire', ['A'])).toEqual([]);
});

it('opens a regular product without photos in Photo mode with a 3D action', () => {
  const { catalog } = wp5Context;
  const html = provide(fallback, <CatalogInspectDialog catalog={catalog} onClose={() => {}}
    product={catalog.productById['base-02-round-spring-ring']} />);
  expect(html).toContain('data-photo-mode="photo"');
  expect(html).toContain('Foto produk asli segera hadir');
  expect(html).toContain('Tampilkan 3D');
  expect(html).toContain('/image/components/base-02-round-spring-ring.svg');
  expect(html).toContain('Pilihan warna: ');
  for (const absent of ['data-anatomy-preview', 'Geser untuk memutar 360°', 'data-photo-place', 'Tampilkan Foto']) {
    expect(html).not.toContain(absent);
  }
});

it('uses the same verified registered photo for a regular card and its detail gallery', () => {
  const file = 'base-02-round-spring-ring-hitam.webp';
  const entries = [
    { file, badgeId: 'Warna Hitam', badgeEn: 'Black', altId: '{name} hitam' },
    { file: 'absent.webp', badgeId: 'Putih', badgeEn: 'White' },
  ];
  const photos = resolvePublicCatalogPhotos(entries, new Set([file]));
  expect(photos).toHaveLength(1);
  expect(photos[0].src).toBe(`/image/catalog/${file}`);
  const lookup = vi.spyOn(photoRegistry, 'catalogPhotos');
  lookup.mockImplementation(id => id === 'base-02-round-spring-ring' ? photos : []);
  try {
    const html = page('/katalog#base', fallback);
    expect(html).toContain(`src="${photos[0].src}"`);
    const { catalog } = wp5Context;
    const detail = provide(fallback, <CatalogInspectDialog catalog={catalog} onClose={() => {}}
      product={catalog.productById['base-02-round-spring-ring']} />);
    expect(detail).toContain(`src="${photos[0].src}"`);
    expect(detail).toContain('Warna Hitam');
    expect(detail).toContain('Tampilkan 3D');
    expect(detail).not.toContain('Foto berikutnya');
    expect(detail).not.toContain('absent.webp');
  } finally {
    lookup.mockRestore();
  }
});

it('capitalizes material labels without changing existing descriptors', () => {
  expect(formatCatalogMaterial('resin', 'id')).toBe('Resin');
  expect(formatCatalogMaterial('metal', 'en')).toBe('Metal');
  expect(formatCatalogMaterial('Besi / Zinc Alloy', 'id')).toBe('Besi / Zinc Alloy');
});

it('assembles a charm above the unchanged opening text', () => {
  const html = renderToStaticMarkup(<LocaleProvider><CatalogLoading /></LocaleProvider>);
  expect(html).toContain('rakit-charm');
  expect(html).toContain('aria-hidden="true"');
  expect(html).not.toContain('rakit-tunda');
  expect(html).toMatch(/<p role="status"[^>]*>Menyiapkan katalog/);
});
