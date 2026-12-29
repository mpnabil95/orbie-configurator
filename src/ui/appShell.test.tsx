import { catalogPhotos } from './components/catalog/catalogPhotoRegistry';
import { studioWorkspace } from './i18n/studioWorkspace';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { BootstrapView } from '../app/App';
import type { ReadyCatalog } from '../application/catalogStore';
import type { SlotSummary } from '../application/studioPersistenceController';
import { createStudioState, selectStudioDerivedView, type StudioState } from '../application/studioController';
import { LICHERA_SERIES, type ValidatedReferenceContext } from '../domain/controlledData';
import { listAvailableAnchors } from '../domain/occupancy';
import { wp5Context as context } from '../test/wp5Reference';
import { AppRoutes } from './AppShell';
import CatalogProvider from './catalog/CatalogProvider';
import { useStageController } from './components/beranda/useStageController';
import InspectorPanel from './components/studio/InspectorPanel';
import { LocaleContext } from './i18n/localeContext';
import Studio from './pages/Studio';
import OrderSummaryDialog from './components/order/OrderSummaryDialog';
import { getCopy } from './i18n';
import { LocaleProvider } from './i18n/LocaleProvider';
import DesainTersimpan from './pages/DesainTersimpan';
import { cycleSnapDotsMode, snapDotsLabel, visibleSnapDots, type SnapDotsMode } from './studio/snapDots';
import type { StudioControllerHandle } from './studio/useStudioController';

function renderRoute(path: string, ctx: ValidatedReferenceContext = context, locale: 'id' | 'en' = 'id'): string {
  return renderToStaticMarkup(
    <LocaleContext value={{ locale, copy: getCopy(locale), setLocale: () => {} }}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes context={ctx} />
      </MemoryRouter>
    </LocaleContext>,
  );
}

function pricingSectionHtml(html: string): string {
  const start = html.indexOf('id="harga"');
  const end = html.indexOf('</section>', start);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end);
}

function charmPricingCardHtml(pricingHtml: string): string {
  const marker = pricingHtml.indexOf('pricing-component-card--charm');
  const start = pricingHtml.lastIndexOf('<article', marker);
  const end = pricingHtml.indexOf('</article>', start);
  expect(marker).toBeGreaterThan(-1);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return pricingHtml.slice(start, end);
}

describe('UI shell SSR routes (router-agnostic AppRoutes, refinement 3)', () => {
  it('renders Beranda at / with dynamic catalog identity, starter price, and customer copy', () => {
    const html = renderRoute('/');
    expect(html).toContain('ORBIÉ');
    expect(html).toContain('Pratinjau 3D Interaktif');
    expect(html).toContain('Rancang di 3D, Wujudkan Gayamu.');
    expect(html).toContain('[01] Base');
    expect(html).toContain('[02] Konektor');
    expect(html).toContain('[03] Charm');
    expect(html).not.toContain('[04] Charm');
    expect(html).toContain('Motif huruf starter');
    expect(html).toContain('26 huruf pilihan • 11 motif resin artisan');
    expect(html).toContain('cta-final-charm--without-badge');
    expect(html).toContain('Lobster Clasp');
    expect(html).toContain('Rp 8.180');
    expect(html).toContain('Intip estimasi ');
    expect(html).toContain('ESTIMASI IDR');
    expect(html.match(/data-starter-row=/g)).toHaveLength(6);
    expect(html.match(/data-starter-ring-included=/g)).toHaveLength(4);
    const receipt = pricingSectionHtml(html);
    expect(receipt).toContain('Jump Ring 10 mm');
    expect(receipt).toContain('Jump Ring 6 mm');
    expect(html).toContain('6 komponen siap pakai');
    expect(html).toContain('image/cta-charm-left.webp');
    expect(html).toContain('image/cta-charm-right.webp');
    expect(html).toContain('ESTIMASI DESAIN AWAL');
  });


  it.each(['id', 'en'] as const)('renders customer-facing Home copy in %s', locale => {
    const html = renderRoute('/', context, locale);
    const visibleText = html.replace(/<[^>]*>/g, ' ');
    const hero = getCopy(locale).home.hero;
    expect(visibleText).toContain(getCopy(locale).footer.tagline);
    expect(visibleText).toContain(hero.headlineTop);
    expect(visibleText).toContain(hero.headlineAccent);
    const headline = html.match(/<h1 class="hero-headline[\s\S]*?<\/h1>/)?.[0] ?? '';
    expect(headline).not.toBe('');
    expect(headline).toMatch(/<img(?=[^>]*src="[^"]*image\/y2k\/hero-custom-bag-charms\.webp")(?=[^>]*alt="")(?=[^>]*aria-hidden="true")[^>]*>/);
    expect(headline).toContain(`width="1400"`);
    expect(headline).toContain(`height="1050"`);
    expect(html).not.toContain('chrome-swoosh.webp');
    expect(html).not.toContain('orbie-hero-display');
    expect(visibleText).toContain(getCopy(locale).home.pricing.receiptNotice);
    expect(visibleText).not.toMatch(/MVP-D06|WP-2|IndexedDB|CHARM_02|0\/0 slot digital|tanpa checkout|no checkout/i);
    expect(html).toContain('data-mvp-d06="true"');
  });

  it.each([false, true])('renders the Hero rotation control with reduced motion set to %s', reducedMotion => {
    function RotationState() {
      const { autoRotate } = useStageController();
      return <span>{String(autoRotate)}</span>;
    }

    const matchMedia = vi.fn(() => ({ matches: reducedMotion }));
    vi.stubGlobal('window', { matchMedia });
    try {
      const control = renderRoute('/').match(/<button[^>]*>360°<\/button>/)?.[0];
      expect(control).toBeDefined();
      expect(renderToStaticMarkup(<RotationState />)).toBe(`<span>${!reducedMotion}</span>`);
      expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
      if (reducedMotion) {
        expect(control).not.toContain('aria-pressed');
      } else {
        expect(control).toContain('aria-pressed="true"');
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    ['id', 'Pratinjau 3D Interaktif', 'Desain Awal', 'Seret Untuk Memutar', 'Pisahkan Komponen', 'Satukan Komponen', 'Reset Kamera', 'tombol panah'],
    ['en', 'Interactive 3D Preview', 'Starter Design', 'Drag To Rotate', 'Separate Parts', 'Combine Parts', 'Reset Camera', 'arrow keys'],
  ] as const)('renders localized stage labels and a separate keyboard description in %s', (locale, title, badge, hint, separate, combine, reset, keyboard) => {
    const html = renderRoute('/', context, locale);
    const capsule = html.slice(html.indexOf('class="hero-capsule '), html.indexOf('class="beranda-hero-highlights'));
    const preview = capsule.slice(capsule.indexOf('aria-describedby='), capsule.indexOf('hero-stage-controls'));
    const descriptionId = preview.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(descriptionId).toBeTruthy();
    expect(preview).toContain(`aria-hidden="true" class="hero-capsule-hint hero-capsule-drag-hint text-center text-xs leading-relaxed">${hint}</p>`);
    expect(preview).toContain(`id="${descriptionId}" class="sr-only">`);
    expect(getCopy(locale).home.stage.keyboardHint).toContain(keyboard);
    for (const label of [title, badge, separate, reset, '360°']) expect(capsule).toContain(label);
    expect(getCopy(locale).home.stage.actionCollapse).toBe(combine);
  });

  it('renders the eleven starter motif radios open and uses decorative chrome artwork', () => {
    const html = renderRoute('/');
    const picker = html.match(/<fieldset class="hero-motif-picker[\s\S]*?<\/fieldset>/)?.[0] ?? '';
    expect(picker.match(/type="radio"/g)).toHaveLength(11);
    expect(picker).not.toContain('disabled');
    expect(picker).toMatch(/<input(?=[^>]*aria-label="Dark Galaxy")(?=[^>]*checked="")[^>]*>/);
    expect(picker).toContain('Pilih motif untuk pratinjau 3D');
    expect(picker.match(/class="hero-motif-swatch"/g)).toHaveLength(11);
    expect(picker.match(/class="hero-motif-name"/g)).toHaveLength(11);
    for (const label of ['Dark Galaxy', 'Black Forest', 'Jasmine Lumire', 'Golden Flower', 'Dreamy Cloud', 'Violet Allure', 'Frozen']) {
      expect(picker).toContain(label);
    }
    expect(picker).toContain('--motif-swatch:radial-gradient');
    expect(picker).toContain('Aktif');
    expect(picker).toContain('Navy malam dengan kilau nebula sian');
    const chromeImages = [...html.matchAll(/<img[^>]*src="[^"]*image\/y2k\/([^"]+)"[^>]*>/g)];
    // Decorative chrome artwork stays aria-hidden; the Resin LICHÉRA showcase photo is a
    // content image and carries localized alt text instead.
    const decorativeChrome = chromeImages.filter(image => image[0].includes('aria-hidden="true"'));
    expect([...new Set(decorativeChrome.map(image => image[1]))].sort()).toEqual([
      'chrome-chains.webp', 'chrome-corner.webp', 'chrome-frame.webp',
      'chrome-heart.webp', 'chrome-star-orbit.webp', 'hero-custom-bag-charms.webp',
    ]);
    for (const [image] of decorativeChrome) expect(image).toContain('aria-hidden="true"');
    const resinPhoto = chromeImages.find(image => image[1] === 'beranda-resin-lichera.webp')?.[0] ?? '';
    expect(resinPhoto).toContain('alt="');
  });

  it('keeps hero motif helper and character copy in ID/EN parity', () => {
    const id = getCopy('id').home.hero;
    const en = getCopy('en').home.hero;
    expect(Object.keys(en.motifCharacters)).toEqual(Object.keys(id.motifCharacters));
    const picker = renderRoute('/', context, 'en')
      .match(/<fieldset class="hero-motif-picker[\s\S]*?<\/fieldset>/)?.[0] ?? '';
    expect(picker).toContain('Pick a motif for live 3D preview');
    expect(picker).toContain('Midnight navy with a cyan nebula streak');
  });

  it('renders each marquee with one accessible text list and a keyboard-operable pause button', () => {
    const html = renderRoute('/');
    for (const region of html.matchAll(/class="orbie-marquee"([\s\S]*?)<\/button>/g)) {
      expect(region[1].match(/class="sr-only"/g)).toHaveLength(1);
      expect(region[1]).toContain('class="orbie-marquee-viewport" aria-hidden="true"');
      expect(region[1]).toContain('type="button" class="orbie-marquee-toggle"');
      expect(region[1]).toContain('aria-label="Jeda teks berjalan"');
    }
    expect(html.match(/class="orbie-marquee-toggle"/g)).toHaveLength(2);
  });

  it('groups LICHÉRA letters into one Charm price row without changing the receipt', () => {
    const pricingHtml = pricingSectionHtml(renderRoute('/'));
    const charmHtml = charmPricingCardHtml(pricingHtml);

    expect(charmHtml.match(/pricing-component-row/g)).toHaveLength(4);
    expect(pricingHtml.match(/pricing-component-row/g)).toHaveLength(16);
    expect(charmHtml).toContain('Huruf LICHÉRA A–Z');
    expect(charmHtml).toContain('26 huruf, 11 desain resin. Harga sama untuk semua huruf.');
    expect(charmHtml).not.toMatch(/>LICHÉRA [A-Z]</);
    expect(pricingHtml).toContain('LICHÉRA F');
    expect(pricingHtml).toContain('Rp 8.180');
  });

  it('shows the lowest LICHÉRA price with a from prefix when letter prices differ', () => {
    const letter = context.catalog.selectableCards.find(
      (product) => product.series === LICHERA_SERIES && product.unitPriceIdr === 5000,
    );
    if (!letter) throw new Error('Expected a LICHÉRA letter priced at Rp 5.000');
    const changedLetter = { ...letter, unitPriceIdr: letter.unitPriceIdr + 1000 };
    const adjustedContext: ValidatedReferenceContext = {
      ...context,
      catalog: {
        ...context.catalog,
        products: context.catalog.products.map((product) =>
          product.id === changedLetter.id ? changedLetter : product,
        ),
        selectableCards: context.catalog.selectableCards.map((product) =>
          product.id === changedLetter.id ? changedLetter : product,
        ),
        productById: {
          ...context.catalog.productById,
          [changedLetter.id]: changedLetter,
        },
      },
    };

    const pricingHtml = pricingSectionHtml(renderRoute('/', adjustedContext));
    const charmHtml = charmPricingCardHtml(pricingHtml);

    expect(charmHtml).toContain('mulai Rp 5.000');
    expect(charmHtml).toContain('26 huruf, 11 desain resin.');
    expect(charmHtml).not.toContain('Harga sama untuk semua huruf.');
  });

  it.each(['/', '/katalog', '/desain-tersimpan', '/tidak-ada'])(
    'marks elements for animate-on-scroll at %s without hiding them in the markup', path => {
      const html = renderRoute(path);
      expect(html).toContain('data-aos="');
      expect(html).not.toContain('data-aos-state');
    });

  it('renders the redesigned component showcase with dynamic catalog facts and static previews', () => {
    const html = renderRoute('/');
    const showcaseStart = html.indexOf('id="komponen"');
    const anatomyStart = html.indexOf('id="anatomi"');
    const showcaseHtml = html.slice(showcaseStart, anatomyStart);

    expect(showcaseStart).toBeGreaterThan(-1);
    expect(anatomyStart).toBeGreaterThan(showcaseStart);
    expect(showcaseHtml).toContain('KOMPONEN ORBIÉ');
    expect(showcaseHtml).toContain('Empat peran untuk ');
    // All four cards share one identical 5-row body, so no card carries starter-only
    // footer clutter or a per-card price suffix.
    expect(showcaseHtml).not.toContain('Ada di desain awal');
    expect(showcaseHtml).not.toContain('>simulasi<');
    expect(showcaseHtml).not.toContain('data-non-selectable="true"');
    expect(showcaseHtml).toContain('01–04 / 41');
    expect(showcaseHtml).toContain('41 komponen modular');
    expect(showcaseHtml).toContain('/image/components/base-04-lobster-clasp.svg');
    expect(showcaseHtml).toContain('/image/components/connector-01-jump-ring-10mm.svg');
    expect(showcaseHtml).toContain('image/y2k/beranda-resin-lichera.webp');
    expect(showcaseHtml).toContain('Resin LICHÉRA');
    // Card 4 renders its concise subtitle in the exact same slot element as Cards 1-3.
    expect(showcaseHtml).toMatch(
      /<p class="showcase-card-subtitle[^"]*">26 huruf A–Z • 11 motif resin<\/p>/,
    );
    expect(showcaseHtml).not.toContain('clip-path');
    expect(showcaseHtml).not.toContain('showcase-resin-preview');
    expect(showcaseHtml).not.toMatch(/>LICHÉRA F</);
    for (const slot of ['showcase-card-eyebrow', 'showcase-card-title', 'showcase-card-subtitle', 'showcase-card-price', 'showcase-card-cta']) {
      expect(showcaseHtml.match(new RegExp(slot, 'g'))).toHaveLength(4);
    }
    expect(showcaseHtml).toContain('Jump Ring');
    expect(showcaseHtml).toContain('Lihat Konektor');
    const cards = [...showcaseHtml.matchAll(/data-showcase-card="([^"]+)"/g)].map(match => match[1]);
    expect(cards.map(id => context.catalog.productById[id].role)).toEqual(['base', 'connector', 'chain', 'charm']);
    expect(showcaseHtml).toContain('aria-label="Filter peran komponen"');
    expect(showcaseHtml).not.toContain('Ring Sambung / Jump Ring');
    expect(showcaseHtml).toContain('data-active="true"');
  });

  it('renders the Resin LICHÉRA subtitle in the showcase section so it can never silently disappear', () => {
    const html = renderRoute('/');
    const showcaseHtml = html.slice(html.indexOf('id="komponen"'), html.indexOf('id="anatomi"'));
    expect(showcaseHtml).toContain('Resin LICHÉRA');
    expect(showcaseHtml).toContain('26 huruf A–Z • 11 motif resin');
    const resinCard = showcaseHtml
      .split('data-showcase-card="charm-lichera-letter-f"')[1]
      ?.split('</article>')[0] ?? '';
    // Strict card-scoped order inside Card 04 / CHARM only.
    const titleMatch = resinCard.match(
      /<h3 class="showcase-card-title[^"]*">Resin LICHÉRA<\/h3>/,
    );
    const subtitleMatch = resinCard.match(
      /<p class="(showcase-card-subtitle[^"]*)">([^<]*)<\/p>/,
    );
    const priceMatch = resinCard.match(
      /<p class="showcase-card-price[^"]*">Rp 5\.000<\/p>/,
    );
    expect(titleMatch).not.toBeNull();
    expect(subtitleMatch?.[2]).toBe('26 huruf A–Z • 11 motif resin');
    expect(subtitleMatch?.[1]).not.toMatch(/sr-only|\bhidden\b/);
    expect(subtitleMatch?.[1]).toContain('showcase-card-subtitle');
    expect(priceMatch).not.toBeNull();
    const titleIndex = resinCard.indexOf(titleMatch?.[0] ?? '');
    const subtitleIndex = resinCard.indexOf(subtitleMatch?.[0] ?? '');
    const priceIndex = resinCard.indexOf(priceMatch?.[0] ?? '');
    expect(titleIndex).toBeGreaterThan(-1);
    expect(subtitleIndex).toBeGreaterThan(titleIndex);
    expect(priceIndex).toBeGreaterThan(subtitleIndex);
    expect(resinCard.match(/class="showcase-card-subtitle/g)).toHaveLength(1);
  });

  it('renders the redesigned anatomy section with data-driven tabs and SSR-safe preview placeholder', () => {
    const html = renderRoute('/');
    const anatomyStart = html.indexOf('id="anatomi"');
    const manifestoStart = html.indexOf('id="manifesto"');

    expect(anatomyStart).toBeGreaterThan(-1);
    expect(manifestoStart).toBeGreaterThan(anatomyStart);

    const anatomyHtml = html.slice(anatomyStart, manifestoStart);
    const anatomyText = anatomyHtml
      .replace(/<!--.*?-->/g, '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ');

    expect(anatomyText).toContain('EMPAT PERAN');
    expect(anatomyHtml).toContain('data-anatomy-badge="true"');
    expect(anatomyHtml).toContain('anatomy-badge-sparkle');
    expect(anatomyHtml).toContain('data-anatomy-celestial="true"');
    expect(anatomyHtml).toContain('anatomy-celestial-grid');
    const anatomyStarCount = (anatomyHtml.match(/data-anatomy-star=/g) ?? []).length;
    expect(anatomyStarCount).toBeGreaterThanOrEqual(14);
    expect(anatomyStarCount).toBeLessThanOrEqual(18);
    expect(
      (anatomyHtml.match(/data-anatomy-shooting-star=/g) ?? []).length,
    ).toBe(3);
    expect(anatomyText).toContain('Kenali tiap bagian');
    expect(anatomyText).toContain('charm-mu.');
    expect([...anatomyHtml.matchAll(/data-anatomy-tab="([^"]+)"/g)].map(match => match[1]))
      .toEqual(['base', 'connector', 'chain', 'charm']);

    const charmTabMarker = anatomyHtml.indexOf('data-anatomy-tab="charm"');
    const charmTabStart = anatomyHtml.lastIndexOf('<button', charmTabMarker);
    const charmTabEnd = anatomyHtml.indexOf('</button>', charmTabMarker);
    const charmTab = anatomyHtml.slice(charmTabStart, charmTabEnd);
    expect(charmTab).toContain('aria-selected="true"');
    expect(charmTab).toContain('Dipilih');

    expect(anatomyHtml).toContain('data-anatomy-panel="charm"');
    expect(anatomyHtml).toContain('data-anatomy-product="charm-02-crescent-moon-star"');
    expect(anatomyHtml).toContain('data-anatomy-selectable="true"');
    expect(anatomyText).toContain('Charm Bulan Sabit &amp; Bintang');
    expect(anatomyText).toContain('Rp 600');
    expect(anatomyText).toContain('Besi / Zinc Alloy');
    expect(anatomyText).toContain('20 × 16 mm');
    expect(anatomyText).toContain('Silver');
    expect(anatomyText).toContain('Satu pilihan finishing');
    expect(anatomyText).toContain('Racik di Studio 3D ↗');
    expect(anatomyHtml).not.toContain('<select');
    for (const id of 'abcdefghijklmnopqrstuvwxyz') expect(anatomyHtml).toContain(`value="charm-lichera-letter-${id}"`);
    expect(anatomyText).toContain('Pratinjau 3D bersifat ilustratif.');
    expect(anatomyText).toContain('PRATINJAU 3D');
    expect(anatomyText).toContain('Charm Bulan Sabit &amp; Bintang · Silver');
    expect(anatomyText).toContain('04 / 04');
    expect(anatomyHtml).toContain('href="/katalog#charm"');
    expect(anatomyHtml).toContain('data-anatomy-preview="placeholder"');
    expect(anatomyText).toContain('Memuat model 3D…');
    expect(anatomyHtml).not.toContain('<canvas');
    expect(anatomyText).not.toContain('360');
    expect(anatomyHtml).not.toContain('360°');
    expect(anatomyHtml).not.toContain('OrbitControls');
    expect(anatomyHtml).not.toContain('Bawaan Starter');
  });

  it('renders the redesigned manifesto flow with catalog facts, ARIA tabs, and local disclaimer', () => {
    const html = renderRoute('/');
    const manifestoStart = html.indexOf('id="manifesto"');
    const pricingStart = html.indexOf('id="harga"');

    expect(manifestoStart).toBeGreaterThan(-1);
    expect(pricingStart).toBeGreaterThan(manifestoStart);

    const manifestoHtml = html.slice(manifestoStart, pricingStart);
    const manifestoText = manifestoHtml
      .replace(/<!--.*?-->/g, '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ');

    expect(manifestoText).toContain('ALUR RAKIT');
    expect(manifestoText).toContain('Pilih pengaitmu.');
    expect(manifestoText).toContain('Racik gayamu.');
    expect(manifestoText).toContain('Simpan favoritmu.');
    expect(manifestoText).toContain('Mulai dari desain awal.');
    expect(manifestoText).toContain('Lihat alur rakitnya ↓');
    expect(manifestoText).toContain('ALUR SINGKAT ORBIÉ');
    expect(manifestoText).toContain('Tiga langkah untuk mulai.');

    expect(manifestoHtml).toContain('role="tablist"');
    expect(manifestoHtml).toContain('role="tab"');
    expect(manifestoHtml).toContain('role="tabpanel"');
    expect(manifestoHtml).toContain('id="steps-panel"');
    expect(manifestoHtml).toContain('aria-selected="true"');
    expect(manifestoHtml).toContain('data-manifesto-tab="01"');
    expect(manifestoHtml).toContain('data-manifesto-panel="01"');
    expect(manifestoHtml).toContain('manifesto-deck-depth');
    expect(manifestoHtml).toContain('manifesto-window-dots');
    expect(manifestoHtml).not.toContain('manifesto-step-badge');
    expect(manifestoHtml).not.toContain('manifesto-folder-plate-layer');
    expect(manifestoHtml).not.toContain('manifesto-deck-card-shape');
    expect((manifestoText.match(/STEP 01/g) ?? [])).toHaveLength(1);

    expect(manifestoText).toContain('Pilih Base &amp; Rantai.');
    expect(manifestoText).toContain('4 Pilihan Base');
    expect(manifestoText).toContain('4 Varian Rantai');
    expect(manifestoText).toContain('Starter Siap Rakit');
    expect(manifestoText).toContain('Buka Studio 3D ↗');
    expect(manifestoText).toContain('01 / 03');
    expect(manifestoText).toContain('ORBIÉ // STEP 01');

    expect(manifestoHtml).toContain('/image/icon-card.webp');
    expect(manifestoHtml).toContain('data-manifesto-logo="true"');
    expect(manifestoText).toContain(
      'Simpan hingga 5 desain di browser ini.',
    );
    expect(manifestoHtml).toContain('data-mvp-d06="true"');

    expect(manifestoText).toContain('Simpan desainmu');
    expect(manifestoText).not.toContain('real-assets-v1');
    expect(manifestoText).not.toContain('daun aman');
    expect(manifestoText).not.toContain('token yang diizinkan');
    expect(manifestoText).not.toContain('lolos verifikasi integritas');
  });

  it('renders four component groups and the eleven artisan motifs on /katalog', () => {
    const html = renderRoute('/katalog');
    const ids = [...html.matchAll(/data-selectable-card="([^"]+)"/g)].map(match => match[1]);
    expect(ids.sort()).toEqual(context.catalog.selectableCards.filter(product => !product.series).map(product => product.id).sort());
    expect(html).not.toMatch(/data-lichera-card|data-lichera-letter=|Blank \(Putih Kosong\)/);
    expect(html.match(/data-lichera-design=/g)).toHaveLength(11);
    expect(html).toContain('11 Motif Artisan · Tersedia 26 Huruf A–Z · Rp 5.000');
    expect(html).toContain('Coba 26 Huruf di Studio 3D ↗');
    expect(html).toContain('+ KOLEKSI KOMPONEN ORBIÉ');
    const sections = [
      ['base', 4, '01 // BASE — 4 PILIHAN'],
      ['connector', 4, '02 // KONEKTOR — 4 PILIHAN'],
      ['chain', 4, '03 // RANTAI — 4 PILIHAN'],
      ['charm', 3, '04 // CHARM LOGAM — 3 PILIHAN'],
    ] as const;
    for (const [role, count, heading] of sections) {
      const start = html.indexOf(`id="${role}"`);
      const grid = html.slice(start, html.indexOf('</section>', start));
      expect(grid).toContain(heading);
      expect(grid.match(/data-selectable-card=/g)).toHaveLength(count);
      expect(grid).toContain(role === 'charm' ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4');
    }
    expect(html.indexOf('id="connector-guide-title"')).toBeGreaterThan(html.indexOf('id="connector"'));
    expect(html.indexOf('id="connector-guide-title"')).toBeLessThan(html.indexOf('id="chain"'));
    expect(html).toContain('Konektor yang bisa dipilih');
    expect(html).toContain('Flat Split Ring');
    expect(html).toContain('Figure-8');
    expect(html).toContain('ring penghubung');
    expect(html).toContain('Rp 2.500');
    expect(html).toContain('Rp 350');
    const groupPositions = ['base', 'connector', 'chain', 'charm'].map(role => html.indexOf(`id="${role}"`));
    expect(groupPositions.every(position => position > 0)).toBe(true);
    expect(groupPositions).toEqual([...groupPositions].sort((a, b) => a - b));

    for (const product of context.catalog.selectableCards.filter(product => !product.series)) {
      const card = html.split(`data-selectable-card="${product.id}"`)[1].split('</article>')[0];
      expect(card).toContain(`src="${catalogPhotos(product.id)[0]?.src ?? `/image/components/${product.id}.svg`}"`);
      expect(card).toContain('catalog-collectible');
      expect(card).toContain('Rincian');
      for (const token of product.allowedColors.slice(0, 5)) {
        expect(html).toContain(`data-color-id="${token.colorId}"`);
      }
    }
    expect(html.match(/data-starter-badge="true"/g)).toHaveLength(5);
    expect(html).toContain('Pratinjau 3D dan dimensi bersifat ilustratif.');
    expect(html).toContain('Racik di Studio 3D →');
  });

  it('maps #connector to the four connector cards', () => {
    const html = renderRoute('/katalog#connector');
    expect(html.match(/data-selectable-card=/g)).toHaveLength(4);
    expect(html).toContain('data-selectable-card="connector-03-split-ring"');
  });

  it('renders the Studio workspace with the starter assembly and compact controls', () => {
    const html = renderRoute('/studio');
    expect(html).toContain('Rp 8.180');
    expect(html).toContain('data-reference-estimate=""');
    expect(html).toContain('data-reference-disclosure=""');
    expect(html).toContain('Tukar Base');
    expect(html).not.toContain('Periksa kompatibilitas fixture');
    expect(html).not.toContain('Coba kemampuan di luar cakupan');
    expect(html).not.toContain('real-assets-v1@1.5.0');
    expect(html).not.toContain('Instans terpilih');
    expect(html).not.toContain('data-slot-summary');
    expect(html).not.toContain('Kembali ke komposisi starter');
    expect(html).not.toContain('Racik di Studio 3D ↗');
    expect(html).toContain('data-scene-viewport=""');
    expect(html).toContain('background:#232732');
    expect(html).toContain('Tangkap PNG');
    for (const tab of ['Base', 'Konektor', 'Rantai', 'Charm']) expect(html).toContain(`class="studio-segment">${tab}</button>`);
    expect(html).not.toContain('41 item');
    expect(html).not.toMatch(/(?:Base|Konektor|Rantai|Charm) \(\d+\)/);
    expect(html).toContain('studio-branch');
    expect(html).toContain('+1 titik');
    expect(html).toContain('studio-total-value');
    expect(html).toContain('data-product-card="connector-03-split-ring"');
    for (const instance of context.starter.instances) {
      expect(html).toContain(`data-assembly-instance="${instance.id}"`);
      expect(html).not.toContain(`value="${instance.id}"`);
    }
    expect(html).toContain('data-persistence-status="unsaved"');
    expect(html).toContain('>Simpan</button>');
    expect(html).not.toContain('Simpan sebagai Baru');
    expect(html).toContain('Reset Desain');
    expect(html).toContain('data-order-trigger');
    expect(html).toContain('Order / Salin Ringkasan');
    expect(html).toContain('data-order-summary-dialog');
    expect(html).toContain('Ringkasan Pesanan');
    expect(html).toContain('Susunan Rakitan');
    const workspace = html.split('data-order-summary-dialog')[0];
    expect(workspace).not.toContain('(BOM)');
    expect(workspace).not.toContain('data-aos=');
  });

  it('renders the Soft Y2K Studio polish without changing catalog or assembly semantics', () => {
    const html = renderRoute('/studio');
    expect(html).toContain('Editor Komponen');
    expect(html).toContain('6 komponen');
    expect(html).toMatch(/<h2 id="studio-preview-title" class="sr-only">Pratinjau 3D<\/h2>/);
    expect(html).toContain('Buka Desain');
    expect(html).not.toContain('Estimasi referensi komponen simulasi');
    const catalogPanel = html.split('id="studio-catalog-title"')[1].split('data-candidate-footer')[0];
    expect(catalogPanel.match(/>Aktif</g)).toHaveLength(1);
    expect(catalogPanel).not.toContain('>Connector<');
    expect(catalogPanel).toContain('data-product-card="connector-03-split-ring"');
    expect(html.match(/data-assembly-instance=/g)).toHaveLength(6);
  });

  it('keeps bilingual WP-6 persistence copy and starter bundle references', () => {
    for (const locale of ['id', 'en'] as const) {
      const copy = getCopy(locale);
      expect(copy.persistence.saveFirst).toBeTruthy();
      expect(Object.keys(copy.persistence.notices)).toEqual(Object.keys(getCopy('id').persistence.notices));
      expect(Object.keys(copy.order)).toEqual(Object.keys(getCopy('id').order));
      expect(copy.order.trigger).toBeTruthy();
      expect(copy.order.whatsapp).toBeTruthy();
    }
  });

  it('renders five fixed loading slots and performs zero IndexedDB I/O during SSR', () => {
    const open = vi.fn(() => { throw new Error('SSR attempted IndexedDB I/O'); });
    vi.stubGlobal('indexedDB', { open });
    try {
      const html = renderRoute('/desain-tersimpan');
      expect(open).not.toHaveBeenCalled();
      const pageHtml = html.slice(html.indexOf('data-saved-slots'), html.indexOf('</main>'));
      expect(pageHtml).toContain('Lima slot desain lokal');
      expect(pageHtml).toContain('vault-heart-lock.webp');
      expect(pageHtml).not.toContain('vault-chrome-plus.webp');
      expect(html).toMatch(/vault-chain-rail">.*?vault-heart-chains\.webp/);
      expect(html).toMatch(/vault-chain-rail--right">.*?vault-ball-chains\.webp/);
      expect(html.indexOf('class="vault-chain-mount"')).toBeLessThan(html.indexOf('<main'));
      expect(pageHtml).toContain('Pratinjau 3D untuk referensi digital.');
      expect(pageHtml).not.toMatch(/IndexedDB|CR-SAVE-01|MVP-D06|Dirty Guard/);
      expect(pageHtml).not.toContain(getCopy().savedPage.accountHint);
      expect(pageHtml).toContain('href="/studio"');
      expect(pageHtml).toContain('href="/katalog"');
      expect(pageHtml).toContain('aria-valuemax="5"');
      expect(pageHtml).not.toContain('aria-valuenow');
      expect(pageHtml.match(/data-slot-status="loading"/g)).toHaveLength(5);
      for (const label of ['SLOT 01', 'SLOT 02', 'SLOT 03', 'SLOT 04', 'SLOT 05']) {
        expect(pageHtml).toContain(label);
      }
      const buttons = pageHtml.match(/<button[^>]*>/g) ?? [];
      expect(buttons).toHaveLength(0);
      expect(pageHtml).not.toContain('data-empty-slot-link');
      expect(pageHtml.match(/data-capacity-segment="empty"/g)).toHaveLength(5);
      expect(html).not.toContain('type="file"');
      expect(html).not.toContain('data-saved-design=');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps Saved Designs copy in ID/EN parity and its sources free of storage access and glass effects', () => {
    expect(Object.keys(getCopy('en').savedPage)).toEqual(Object.keys(getCopy('id').savedPage));

    const sources = [
      'src/ui/pages/DesainTersimpan.tsx',
      'src/ui/components/saved/CloudDesigns.tsx',
      'src/ui/components/saved/SavedVault.tsx',
      'src/ui/components/saved/VaultOrnaments.tsx',
      'src/ui/components/saved/FolderCard.tsx',
      'src/ui/components/saved/MoonOrbitEmblem.tsx',
      'src/ui/components/saved/icons.tsx',
    ];
    for (const path of sources) {
      const content = readFileSync(resolve(process.cwd(), path), 'utf8');
      expect(content, path).not.toMatch(/indexedDB|localStorage|sessionStorage|backdrop/);
    }
  });

  it('renders the localized 404 handoff for unknown routes', () => {
    const html = renderRoute('/tidak-ada');
    expect(html).toContain('Halaman ini belum ada di orbit.');
    expect(html).toContain('href="/studio"');
    expect(html).toContain('href="/katalog"');
  });

  it.each(['id', 'en'] as const)('shows actions and counts by slot state in %s', locale => {
    const slots: readonly SlotSummary[] = [
      {
        kind: 'occupied',
        slotId: 1,
        price: 8180,
        design: context.starter,
        metadata: {
          slotId: 1,
          displayName: 'Gold Starter',
          thumbnail: null,
          lastSavedAt: new Date(0).toISOString(),
          revisionToken: 'rev-1',
        },
      },
      { kind: 'empty', slotId: 2 },
      { kind: 'corrupt', slotId: 3, target: { slotId: 3, expectedRevision: null } },
      { kind: 'incompatible', slotId: 4, target: { slotId: 4, expectedRevision: 'rev-4' } },
      { kind: 'empty', slotId: 5 },
    ];
    const studio = {
      session: { slots, busy: false, dialog: null, loadError: false },
      controller: { askDelete: () => { }, refresh: () => Promise.resolve() },
    } as unknown as StudioControllerHandle;
    const copy = getCopy(locale);
    const renderSlots = (rows: readonly SlotSummary[] | null, loadError = false) => renderToStaticMarkup(
      <LocaleContext value={{ locale, copy, setLocale: () => {} }}>
        <MemoryRouter>
          <DesainTersimpan studio={{ ...studio, session: { ...studio.session, slots: rows, loadError } }}
            catalog={context.catalog} onOpen={() => { }} />
        </MemoryRouter>
      </LocaleContext>,
    );
    const html = renderSlots(slots);
    expect(html.match(/data-order-trigger=/g)).toHaveLength(1);
    expect(html).toContain(copy.order.slotAction);
    expect(html).toContain(`<span class="font-semibold text-[#44485E]">${copy.savedPage.estimate} ·</span> <strong class="font-bold text-[#25243A] tabular-nums">Rp 8.180</strong>`);
    expect(html).not.toContain('data-order-summary-dialog');
    expect(html).toContain('aria-valuenow="3"');
    expect(html.match(/data-capacity-segment="filled"/g)).toHaveLength(3);
    expect(html.match(/data-capacity-segment="empty"/g)).toHaveLength(2);
    for (const slotId of [2, 3, 4, 5]) {
      const start = html.indexOf(`data-slot-id="${slotId}"`);
      const end = html.indexOf('</li>', start);
      const card = html.slice(start, end);
      expect(card).not.toContain('data-order-trigger');
      expect(card).not.toContain(`${copy.savedPage.slotOpen} SLOT`);
      if (slotId === 2 || slotId === 5) {
        expect(card).toMatch(/data-empty-slot-link=""[^>]*href="\/studio"/);
        expect(card).toContain(copy.savedPage.createDesignAria.replace('{slot}', `0${slotId}`));
        expect(card).not.toContain(copy.savedPage.slotPreview);
        expect(card).toContain('vault-chrome-plus.webp');
        expect(card).not.toContain('<button');
      } else {
        expect(card).not.toContain('data-empty-slot-link');
        expect(card).toContain(copy.persistence[slotId === 3 ? 'corrupt' : 'incompatible']);
        expect(card).toContain(`${copy.savedPage.slotDelete} SLOT 0${slotId}`);
        expect(card).not.toContain('disabled=""');
      }
    }

    const empty = renderSlots(slots.map(({ slotId }) => ({ kind: 'empty', slotId })));
    expect(empty).toContain('aria-valuenow="0"');
    expect(empty.match(/data-empty-slot-link/g)).toHaveLength(5);

    const occupied = slots.find(slot => slot.kind === 'occupied')!;
    const full = renderSlots(slots.map(({ slotId }) => ({
      ...occupied, slotId, metadata: { ...occupied.metadata, slotId },
    })));
    expect(full).toContain('aria-valuenow="5"');
    expect(full.match(/data-capacity-segment="filled"/g)).toHaveLength(5);
    expect(full).not.toContain('data-empty-slot-link');

    const unavailable = renderSlots(null, true);
    expect(unavailable.match(/data-slot-status="unknown"/g)).toHaveLength(5);
    expect(unavailable).toContain(copy.persistence.retry);
    expect(unavailable).not.toMatch(/aria-valuenow|data-empty-slot-link|data-persistence-trigger/);
    const previous = renderSlots(slots, true);
    expect(previous).toContain(copy.savedPage.capacityLastKnown);
    expect(previous).not.toContain('data-empty-slot-link');
  });

  it('renders the order dialog summary in SSR and disables stored PNG download when thumbnail is null', () => {
    const html = renderToStaticMarkup(
      <LocaleProvider>
        <OrderSummaryDialog
          open
          designState={context.starter}
          catalog={context.catalog}
          displayName=""
          pngSource={{ kind: 'stored', thumbnail: null }}
          returnFocusTo={createRef<HTMLElement>()}
          onClose={() => { }}
        />
      </LocaleProvider>,
    );
    expect(html).toContain('data-order-summary-dialog');
    expect(html).toContain('Rp 8.180');
    expect(html).toContain('SUSUNAN RAKITAN');
    expect(html).toContain('Desain tersimpan ini tidak memiliki foto pratinjau PNG.');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Unduh Foto Desain \(PNG\)<\/button>/);
    expect(html).toContain('Salin Ringkasan');
    expect(html).toContain('Order via WhatsApp');
  });
});

describe('Studio swap-charm UX', () => {
  const fallbackCatalog: ReadyCatalog = {
    phase: 'ready', origin: 'fallback', context, sceneContext: context,
    availability: null, staleSince: null, canOrder: false,
  };
  const activeCharm = context.starter.instances.find(instance => instance.id === 'instance-charm-starter')!;
  const withAvailability = (availability: ReadyCatalog['availability']): ReadyCatalog => ({
    ...fallbackCatalog, availability,
  });
  const charmState = (selectedProductId?: string, selectedColorId?: string): StudioState => {
    const base = createStudioState(context);
    if (!selectedProductId && !selectedColorId) return base;
    return {
      ...base,
      history: {
        ...base.history,
        present: {
          ...base.history.present,
          instances: base.history.present.instances.map(instance => instance.id === activeCharm.id
            ? { ...instance, productId: selectedProductId ?? instance.productId, colorId: selectedColorId ?? instance.colorId }
            : instance),
        },
      },
    };
  };
  const inLocale = (locale: 'id' | 'en', children: React.ReactNode) => (
    <LocaleContext.Provider value={{ locale, copy: getCopy(locale), setLocale: () => { } }}>
      {children}
    </LocaleContext.Provider>
  );
  const renderInspector = (state: StudioState, locale: 'id' | 'en' = 'id',
    catalog: ReadyCatalog = fallbackCatalog): string => {
    const derived = selectStudioDerivedView(state, catalog.context.catalog);
    return renderToStaticMarkup(
      inLocale(locale, (
        <CatalogProvider catalog={catalog} refresh={async () => true}>
          <InspectorPanel selectedInstance={derived.selectedInstance} catalog={catalog.context.catalog}
            onColorChange={() => { }} onSwapCharm={() => { }} canRemove onRemove={() => { }} />
        </CatalogProvider>
      )),
    );
  };
  const renderStudio = (state: StudioState, locale: 'id' | 'en' = 'id',
    catalog: ReadyCatalog = fallbackCatalog): string => {
    const derived = selectStudioDerivedView(state, catalog.context.catalog);
    const session = {
      studio: state, displayName: '', remote: false, linkedSlotId: null, linkedRevisionToken: null,
      isDirty: false, busy: false, slots: null, loadError: false, dialog: null, notice: null,
    };
    const controller = {
      editName() { }, save() { }, reset() { }, requestComponentDelete: () => false, dismissNotice() { },
      getSnapshot: () => session,
    };
    const studio = {
      state, derived, dispatch: () => { }, session, controller, local: null,
    } as unknown as StudioControllerHandle;
    const options = {
      defaultNames: { 1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'E' } as const,
      capture: async () => null,
    };
    return renderToStaticMarkup(
      inLocale(locale, (
        <MemoryRouter initialEntries={['/studio']}>
          <CatalogProvider catalog={catalog} refresh={async () => true}>
            <Studio context={catalog.context} studio={studio} scene={createRef()} options={options} />
          </CatalogProvider>
        </MemoryRouter>
      )),
    );
  };

  it('keeps swap-charm labels in ID/EN parity', () => {
    const id = getCopy('id').studio.inspector;
    const en = getCopy('en').studio.inspector;
    expect(Object.keys(en)).toEqual(Object.keys(id));
    expect(Object.keys(studioWorkspace.en)).toEqual(Object.keys(studioWorkspace.id));
    expect(id.swapCharm).toBe('Ganti Charm');
    expect(en.swapCharm).toBe('Swap Charm');
    expect(id.swapSelectedCharm).toBe('Ganti Charm Terpilih');
    expect(en.swapSelectedCharm).toBe('Swap Selected Charm');
    expect(id.addAsNew).toBe('Tambah sebagai Baru');
    expect(en.addAsNew).toBe('Add as New');
    expect(id.swapCharmLetters).toBe('Ganti huruf LICHÉRA');
    expect(en.swapCharmLetters).toBe('Swap LICHÉRA letter');
    expect(id.swapCharmMetal).toBe('Charm logam cepat');
    expect(en.swapCharmMetal).toBe('Quick metal charms');
    expect(id.swapCharmOtherMetal).toBe('Charm logam lain');
    expect(en.swapCharmOtherMetal).toBe('Other metal charms');
  });

  it('shows compact letter and motif controls with a separate type disclosure', () => {
    const state = { ...charmState(), selectedInstanceId: activeCharm.id };
    const html = renderInspector(state);
    expect(html).toContain('Ganti jenis charm');
    expect(html.match(/data-swap-letter=/g)).toHaveLength(26);
    expect(html.match(/data-swap-product=/g)).toHaveLength(3);
    expect(html.match(/data-color-id=/g)).toHaveLength(11);
    expect(html.split('data-swap-letter="F"')[1].split('>')[0]).toContain('selected=""');
    expect(html).toContain('Golden Crystal');
    expect(html).not.toContain('Ring Gantung');
    expect(renderInspector(state, 'en')).toContain('Change charm type');
  });

  it('disables archived letters and hides archived metal charms from swap choices', () => {
    const archived = withAvailability({
      'charm-lichera-letter-a': {
        archived: true, stockQty: null, preorder: false, leadTimeDays: null, archivedColorIds: [],
      },
      'charm-03-mini-star': {
        archived: true, stockQty: null, preorder: false, leadTimeDays: null, archivedColorIds: [],
      },
    });
    const state = { ...charmState(), selectedInstanceId: activeCharm.id };
    const html = renderInspector(state, 'id', archived);
    const letterA = html.split('data-swap-letter="A"')[1].split('>')[0];
    const letterC = html.split('data-swap-letter="C"')[1].split('>')[0];
    expect(letterA).toContain('disabled=""');
    expect(letterC).not.toContain('disabled=""');
    expect(html).not.toContain('data-swap-product="charm-03-mini-star"');
    expect(html.match(/data-swap-product=/g)).toHaveLength(2);
  });

  it('offers other active metal charms plus eligible LICHÉRA letters when a metal charm is selected', () => {
    const state = {
      ...charmState('charm-01-double-starburst', 'silver'),
      selectedInstanceId: activeCharm.id,
    };
    const html = renderInspector(state);
    expect(html).toContain('Ganti jenis charm');
    expect(html).not.toContain('data-swap-product="charm-01-double-starburst"');
    expect(html.match(/data-swap-product=/g)).toHaveLength(28);
  });

  it('renders one separate replacement action and an enabled Add as New in the candidate footer', () => {
    const state = {
      ...charmState(), selectedInstanceId: activeCharm.id, activeTab: 'charm' as const,
      candidate: { productId: 'charm-lichera-letter-f', colorId: 'lichera-dark-galaxy' },
    };
    const derived = selectStudioDerivedView(state, context.catalog);
    expect(derived.ports.length).toBeGreaterThan(0);
    const html = renderStudio(state, 'id');
    expect(html).toContain('Ganti Charm Terpilih');
    expect(html).toContain('data-action="swap-selected-charm"');
    expect(html.match(/data-action="swap-selected-charm"/g)).toHaveLength(1);
    expect(html).toMatch(/data-action="add-candidate">\+ Tambah sebagai Baru/);
    expect(html).toContain('Tambah sebagai Baru');

    const english = renderStudio(state, 'en');
    expect(english).toContain('Swap Selected Charm');
    expect(english).toContain('Add as New');
    expect(english).toContain('Connection Points: Selected');
    expect(english).toContain('+1 port');
    for (const tab of ['Base', 'Connector', 'Chain', 'Charm']) expect(english).toContain(`class="studio-segment">${tab}</button>`);
  });

  it('offers physics mode switched off in the bottom bar, with the connection points control in place', () => {
    const html = renderStudio(charmState(), 'id');
    const toggle = html.match(/<button[^>]+data-action="toggle-physics"[^>]*>[^<]*/)?.[0];
    expect(toggle).toContain('aria-pressed="false"');
    expect(toggle).toContain(studioWorkspace.id.physics);
    expect(html).toContain(`>${studioWorkspace.id.physics}</span>`);
    expect(html.indexOf('data-action="toggle-physics"')).toBeGreaterThan(html.indexOf('studio-overlay-navigation'));
    expect(html).toContain(studioWorkspace.id.selectedDots);
    expect(html).toContain('>Geser</button>');
    expect(html).toContain('>Reset Tampilan</button>');
    expect(html).not.toContain(studioWorkspace.id.physicsShake);
  });

  it('cycles connection points cleanly on click and keeps default design ports available', () => {
    const state = charmState();
    const ports = listAvailableAnchors(state.history.present, context.catalog);
    expect(ports.length).toBeGreaterThan(0);
    expect(listAvailableAnchors(createStudioState(context).history.present, context.catalog).length).toBeGreaterThan(0);

    let mode: SnapDotsMode = 'selected';
    expect(snapDotsLabel(mode, studioWorkspace.id)).toBe(studioWorkspace.id.selectedDots);
    expect(visibleSnapDots(ports, mode, state.selectedInstanceId, null).length).toBeLessThanOrEqual(ports.length);
    // One click switches state/label/3D port set; the next click returns without getting stuck.
    mode = cycleSnapDotsMode(mode);
    expect(mode).toBe('all');
    expect(snapDotsLabel(mode, studioWorkspace.id)).toBe(studioWorkspace.id.allDots);
    expect(visibleSnapDots(ports, mode, state.selectedInstanceId, null)).toEqual(ports);
    mode = cycleSnapDotsMode(mode);
    expect(mode).toBe('selected');
    expect(snapDotsLabel(mode, studioWorkspace.id)).toBe(studioWorkspace.id.selectedDots);
    expect(cycleSnapDotsMode(cycleSnapDotsMode(mode))).toBe(mode);

    const button = renderStudio(state, 'en').match(/<button[^>]+data-action="toggle-snap-dots"[^>]*>/)?.[0];
    expect(button).toContain('data-dots-mode="selected"');
    expect(button).toContain('aria-pressed="false"');
    expect(renderStudio(state, 'en')).toContain(studioWorkspace.en.selectedDots);
  });

  it('keeps replacement available when every compatible bridge is archived', () => {
    const state = {
      ...charmState(), selectedInstanceId: activeCharm.id, activeTab: 'charm' as const,
      candidate: { productId: 'charm-lichera-letter-f', colorId: 'lichera-dark-galaxy' },
    };
    const archived = { archived: true, stockQty: null, preorder: false, leadTimeDays: null, archivedColorIds: [] };
    const html = renderStudio(state, 'id', withAvailability({
      'connector-01-jump-ring-10mm': archived,
      'connector-01-jump-ring-6mm': archived,
    }));
    expect(html).toContain(studioWorkspace.id.noTarget);
    const add = html.match(/<button[^>]+data-action="add-candidate"[^>]*>/)?.[0];
    const swap = html.match(/<button[^>]+data-action="swap-selected-charm"[^>]*>/)?.[0];
    expect(add).toContain('disabled=""');
    expect(swap).toBeDefined();
    expect(swap).not.toContain('disabled=""');
  });

  it('keeps normal Add behavior on charm cards when a non-charm instance is selected', () => {
    const state = {
      ...createStudioState(context), activeTab: 'charm' as const,
      candidate: { productId: 'charm-lichera-letter-f', colorId: 'lichera-dark-galaxy' },
    };
    const html = renderStudio(state);
    expect(html).toContain('data-candidate-footer');
    expect(html).not.toContain('data-action="swap-selected-charm"');
    expect(html).toMatch(/data-action="add-candidate">\+ Tambah ke Desain/);
    expect(html.match(/data-lichera-letter=/g)).toHaveLength(26);
    expect(html).toContain('data-lichera-letter="O"');
    expect(html).toContain('data-lichera-letter="P"');
    expect(html).toContain('data-lichera-letter="T"');
    expect(html).toContain('Golden Crystal');
  });

  it('pairs the accessible motif selector with a visual swatch strip', () => {
    const state = { ...charmState(), selectedInstanceId: activeCharm.id };
    const html = renderInspector(state);
    expect(html.match(/data-motif-swatch=/g)).toHaveLength(11);
    expect(html).toContain('data-motif-swatch="lichera-dark-galaxy"');
    expect(html.match(/data-color-id=/g)).toHaveLength(11);
    expect(html.match(/data-swap-letter=/g)).toHaveLength(26);
  });
});

describe('Bootstrap gate fail-closed behavior before READY', () => {
  it('keeps the exact BLOCKED BootstrapView without mounting the configurator shell', () => {
    const html = renderToStaticMarkup(
      <BootstrapView
        state={{
          kind: 'BLOCKED',
          result: {
            status: 'BLOCKED',
            diagnostics: [
              {
                code: 'WP1-INTEGRITY-HASH-MISMATCH',
                stage: 'INTEGRITY',
                path: 'public/assets/glb/Base_01.glb',
                message: 'SHA-256 mismatch',
              },
            ],
          },
        }}
      />,
    );
    expect(html).toContain('Initialization blocked');
    expect(html).toContain('No design was loaded');
    expect(html).not.toContain('Controlled data READY');
    expect(html).not.toContain('real-assets-v1@1.5.0');
    expect(html).not.toContain('data-zero-write-save');
    expect(html).not.toContain('data-selectable-card');
  });

  it('keeps pending BootstrapView from claiming READY or rendering routes', () => {
    const html = renderToStaticMarkup(<BootstrapView state={{ kind: 'pending' }} />);
    expect(html).toContain('Verifying controlled data');
    expect(html).not.toContain('READY');
    expect(html).not.toContain('data-zero-write-save');
  });
});

it('localizes the 10 mm resin sibling bridge guidance', () => {
  expect(getCopy('id').studio.preview.resinSiblingBridge).toContain('Gunakan ring penghubung');
  expect(getCopy('en').studio.preview.resinSiblingBridge).toContain('Use a jump-ring bridge');
});

describe('Studio Midnight Cyber-Chrome structural hooks (Pass A)', () => {
  it('mounts the decorative chain and portal ornaments on /studio only', () => {
    const html = renderRoute('/studio');
    expect(html).toMatch(/<div class="studio-chain-mount"[^>]*aria-hidden="true"[^>]*>/);
    expect(html).toMatch(/<div class="studio-portal-ornaments"[^>]*aria-hidden="true"[^>]*>/);
    expect(html.match(/class="studio-chain-rail /g)).toHaveLength(2);
    expect(html.match(/class="studio-portal-corner /g)).toHaveLength(4);

    const chainImages = html.match(/<img[^>]*studio-chrome-chains\.webp[^>]*>/g) ?? [];
    expect(chainImages).toHaveLength(2);
    const cornerImages = html.match(/<img[^>]*studio-chrome-corner\.webp[^>]*>/g) ?? [];
    expect(cornerImages).toHaveLength(4);
    for (const tag of [...chainImages, ...cornerImages]) {
      expect(tag).toContain('alt=""');
      expect(tag).toContain('aria-hidden="true"');
    }

    for (const path of ['/', '/katalog', '/desain-tersimpan']) {
      const other = renderRoute(path);
      expect(other, path).not.toContain('studio-chain-mount');
      expect(other, path).not.toContain('studio-portal-ornaments');
      expect(other, path).not.toContain('studio-chrome-chains.webp');
      expect(other, path).not.toContain('studio-chrome-corner.webp');
    }
  });

  it('keeps the accessible preview heading and adds only a decorative notch label', () => {
    const html = renderRoute('/studio');
    expect(html).toMatch(/<h2 id="studio-preview-title" class="sr-only">Pratinjau 3D<\/h2>/);
    const notch = html.split('class="studio-portal-notch"')[1].split('</div>')[0];
    expect(notch).toContain('aria-hidden="true"');
    expect(notch).toContain('studio-portal-notch-label');
    expect(notch).toContain('Pratinjau 3D');

    const en = renderRoute('/studio', context, 'en');
    expect(en).toMatch(/<h2 id="studio-preview-title" class="sr-only">3D Preview<\/h2>/);
    expect(en.split('class="studio-portal-notch"')[1].split('</div>')[0]).toContain('3D Preview');
  });

  it('adds decorative Retro Y2K header marks inside the existing panel headings', () => {
    const html = renderRoute('/studio');
    const catalogTitle = html.split('id="studio-catalog-title"')[1].split('</h2>')[0];
    expect(catalogTitle).toContain('01 //');
    expect(catalogTitle).toContain('studio-panel-index');
    expect(catalogTitle).toContain('studio-panel-stripe');
    expect(catalogTitle.match(/class="studio-panel-star /g)).toHaveLength(2);
    expect(catalogTitle.match(/aria-hidden="true"/g)).toHaveLength(4);
    expect(catalogTitle).toContain('Katalog Komponen');

    const inspectorTitle = html.split('id="studio-inspector-title"')[1].split('</h2>')[0];
    expect(inspectorTitle).toContain('02 //');
    expect(inspectorTitle).toContain('studio-panel-index');
    expect(inspectorTitle).toContain('studio-panel-stripe');
    expect(inspectorTitle.match(/class="studio-panel-star /g)).toHaveLength(2);
    expect(inspectorTitle.match(/aria-hidden="true"/g)).toHaveLength(4);
    expect(inspectorTitle).toContain('Editor Komponen');

    expect(html).not.toMatch(/(?:Base|Konektor|Rantai|Charm) \(\d+\)/);
  });

  it('leaves every Pass A Studio contract untouched', () => {
    const html = renderRoute('/studio');
    expect(html).not.toContain('data-aos=');
    expect(html.match(/data-assembly-instance=/g)).toHaveLength(6);
    expect(html.match(/class="studio-segment">/g)).toHaveLength(4);
    expect(html).toContain('>Simpan</button>');
    expect(html).toContain('data-scene-viewport=""');
    expect(html).toContain('background:#232732');
    expect(html).toContain('data-product-card="connector-03-split-ring"');
    expect(html).toContain('data-order-summary-dialog');
    const catalogPanel = html.split('id="studio-catalog-title"')[1].split('data-candidate-footer')[0];
    expect(catalogPanel.match(/>Aktif</g)).toHaveLength(1);
  });
});
