import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { App } from '../app/App';
import type { ReadyCatalog } from '../application/catalogStore';
import { decodeCatalog } from '../data/catalogSource';
import type { SemanticDesignState } from '../domain/semanticState';
import { catalogBody, editedCatalog, type CatalogBody } from '../test/catalogApi';
import { wp5Context } from '../test/wp5Reference';
import { AppRoutes } from './AppShell';
import CatalogLoading from './catalog/CatalogLoading';
import CatalogProvider from './catalog/CatalogProvider';
import CatalogInspectDialog from './components/catalog/CatalogInspectDialog';
import { licheraGallery, productGallery } from './components/catalog/gallery';
import LicheraInspectDialog from './components/catalog/LicheraInspectDialog';
import { LICHERA_DESIGNS } from './components/catalog/licheraPhotos';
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


it('groups active letters and displays the selected live price and preorder lead time', () => {
  const live = fromApi(editedCatalog((data, product) => {
    data.products['charm-lichera-letter-w'].status = 'archived';
    Object.assign(data.products['charm-lichera-letter-a'], {
      fulfillmentType: 'preorder_resin', poLeadTimeDays: 23, archivedColorIds: ['lichera-frozen'],
    });
    product('charm-lichera-letter-a').unitPriceIdr = 12700;
  }));
  const html = page('/katalog#charm', live);
  const card = html.split('data-lichera-card')[1].split('</article>')[0];
  expect(card).toContain('Charm Inisial Resin A–Z');
  expect(card).toContain('Pre-order 23 hari');
  expect(card).toContain('Rp 12.700');
  expect(card.match(/data-lichera-letter=/g)).toHaveLength(25);
  expect(card.match(/data-color-id=/g)).toHaveLength(10);
  expect(card).not.toContain('data-lichera-letter="W"');
  expect(card).toContain('Tambah di Studio');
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
  // Not in the catalog yet: a photo only.
  expect(card('blank')).toContain('Blank (Putih Kosong)');
  expect(card('blank')).not.toContain('Rp');

  const inspect = (slug: string) => {
    const design = LICHERA_DESIGNS.find(entry => entry.slug === slug)!;
    const letters = live.context.catalog.products.filter(product => product.series && product.id !== 'charm-lichera-letter-w');
    return provide(live, <LicheraInspectDialog catalog={live.context.catalog} offered={{ design, letters }}
      onClose={() => {}} />);
  };
  const shown = page('/katalog', fromApi());
  expect([...shown.matchAll(/data-lichera-design="([^"]+)"/g)].map(match => match[1])).toEqual([
    'black-forest', 'blank', 'broken-crystal', 'dark-galaxy', 'dreamy-cloud', 'frozen',
    'golden-crystal', 'golden-flower', 'mystic-smoke', 'mystic-veil', 'violet-allure',
  ]);
  // Photo, name and price only; the gallery and 3D wait behind Inspeksi.
  const compact = shown.split('data-lichera-design="dark-galaxy"')[1].split('</article>')[0];
  expect(compact).toContain('Inspeksi →<span class="sr-only"> Dark Galaxy</span>');
  for (const inside of ['Tampilkan 3D', 'Tambah di Studio', 'type="range"']) expect(compact).not.toContain(inside);

  const popup = inspect('dark-galaxy');
  for (const part of ['Rp 12.700', 'Pre-order 23 hari', 'Tampilkan 3D', 'alt="Foto charm Dark Galaxy huruf G"']) {
    expect(popup).toContain(part);
  }
  for (const gone of ['Tambah di Studio', 'type="range"', 'data-anatomy-preview']) expect(popup).not.toContain(gone);
  expect(inspect('blank')).toContain('belum tersedia');
  for (const absent of ['Tampilkan 3D', 'Rp']) expect(inspect('blank')).not.toContain(absent);

  const cloud = inspect('dreamy-cloud');
  expect(cloud.match(/data-photo-place=/g)).toHaveLength(5);
  expect([...cloud.matchAll(/data-photo-pending="(\d)"/g)].map(match => match[1])).toEqual(['4', '5']);
});

it('orders gallery photos: cover, numbered, then other letters on sale, five at most', () => {
  const photos = { A: 'a', B: 'b', C: 'c', D: 'd', G: 'g' };
  const sources = (numberedPhotos: string[], letters: string, cover: string) =>
    licheraGallery({ photos, numberedPhotos }, [...letters], cover).map(photo => photo.src);
  expect(sources([], 'ABCDEFG', 'G')).toEqual(['g', 'a', 'b', 'c', 'd']);
  expect(sources(['1', '2'], 'ABCDEFG', 'G')).toEqual(['g', '1', '2', 'a', 'b']);
  expect(sources(['1'], 'BDG', 'B')).toEqual(['b', '1', 'd', 'g']);
  expect(sources(['1'], 'EF', 'E')).toEqual(['1']);

  const order = Object.fromEntries(LICHERA_DESIGNS.map(design => [design.slug,
    licheraGallery(design, [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], design.coverLetter).flatMap(photo => photo.letter ?? []).join('')]));
  expect(order).toMatchObject({ 'dark-galaxy': 'GCINO', 'dreamy-cloud': 'CBO', 'golden-flower': 'AKLM', 'mystic-smoke': 'SH' });

  expect(productGallery([], 'drawing')).toEqual([{ src: 'drawing', illustration: true }]);
  expect(productGallery(['1', '2'], 'drawing')).toEqual([{ src: '1' }, { src: '2' }]);
});

it('opens a regular product with its drawing, empty photo places and no 3D yet', () => {
  const { catalog } = wp5Context;
  const html = provide(fallback, <CatalogInspectDialog catalog={catalog} onClose={() => {}}
    product={catalog.productById['charm-02-crescent-moon-star']} />);
  expect(html).toContain('image/components/charm-02-crescent-moon-star.svg');
  expect(html.match(/data-photo-pending=/g)).toHaveLength(4);
  expect(html).toContain('Tampilkan 3D');
  expect(html).toContain('Pilihan warna: ');
  for (const absent of ['<select', 'data-anatomy-preview', 'Tambah di Studio']) expect(html).not.toContain(absent);
});

it('keeps the 3D preview of the A–Z panel with its design choices', () => {
  const { catalog } = wp5Context;
  const html = provide(fallback, <CatalogInspectDialog catalog={catalog} onClose={() => {}}
    product={catalog.productById['charm-lichera-letter-a']} />);
  expect(html).toContain('data-anatomy-preview');
  expect(html.match(/data-color-id=/g)!.length).toBeGreaterThan(1);
  for (const absent of ['data-inspect-popup', 'data-photo-place', '<select']) expect(html).not.toContain(absent);
});

it('assembles a charm above the unchanged opening text', () => {
  const html = renderToStaticMarkup(<LocaleProvider><CatalogLoading /></LocaleProvider>);
  expect(html).toContain('rakit-charm');
  expect(html).toContain('aria-hidden="true"');
  expect(html).not.toContain('rakit-tunda');
  expect(html).toMatch(/<p role="status"[^>]*>Menyiapkan katalog/);
});
