import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { wp5Context as context } from '../test/wp5Reference';

const ROOT = process.cwd();

const rawSourceModules = import.meta.glob('/src/**/*.{ts,tsx,js,jsx,css}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const allSourceEntries = Object.entries(rawSourceModules)
  .map(([path, content]) => [path.replace(/^\//, ''), content] as const)
  .sort(([left], [right]) => left.localeCompare(right));
const productionFiles = allSourceEntries.filter(
  ([path]) => !path.includes('.test.'),
);
const productionPaths = productionFiles.map(([path]) => path);
const uiAndApplicationFiles = productionFiles.filter(
  ([path]) => path.startsWith('src/ui/') || path.startsWith('src/application/'),
);

function read(path: string): string {
  return readFileSync(resolve(ROOT, path), 'utf8');
}

function fileExists(path: string): boolean {
  try {
    readFileSync(resolve(ROOT, path));
    return true;
  } catch {
    return false;
  }
}

describe('Front-end intake migration boundaries', () => {
  it('never imports unmigrated intake mocks/services and contains no Laravel-only references', () => {
    const forbidden = [
      'studioMock',
      'studioService',
      'savedDesignsService',
      'getStudioCatalog',
      'getStudioComposition',
      'listSavedDesigns',
      'readLegacyDraft',
      'validateComposition',
      'orbie.saved-designs',
      'laravel',
      'Laravel',
    ];
    for (const [path, content] of [...uiAndApplicationFiles, ['src/app/App.tsx', read('src/app/App.tsx')] as const]) {
      for (const token of forbidden) {
        expect(content, `${path} must not reference ${token}`).not.toContain(token);
      }
    }
    expect(fileExists('src/ui/mocks/studioMock.js')).toBe(false);
    expect(fileExists('src/ui/services/studioService.js')).toBe(false);
    expect(fileExists('src/ui/services/savedDesignsService.js')).toBe(false);
  });

  it('writes only the orbie.locale.v1 localStorage key from LocaleProvider with SSR guards', () => {
    const provider = read('src/ui/i18n/LocaleProvider.tsx');
    expect(provider).toContain("const STORAGE_KEY = 'orbie.locale.v1';");
    expect(provider).toContain("typeof window !== 'undefined'");
    expect(provider).toContain('localStorage.getItem(STORAGE_KEY)');
    expect(provider).toContain('localStorage.setItem(STORAGE_KEY, locale)');

    for (const [path, content] of productionFiles) {
      if (path === 'src/ui/i18n/LocaleProvider.tsx') continue;
      expect(content, `${path} must not access Web Storage`).not.toMatch(/\b(?:localStorage|sessionStorage)\b/);
      if (path !== 'src/persistence/indexedDbDesignRepository.ts') {
        expect(content, `${path} must not access IndexedDB`).not.toMatch(/\bindexedDB\b/);
      }
      expect(content, `${path} must not declare storage keys`).not.toMatch(
        /['"]orbie\.[A-Za-z0-9._-]+['"]/,
      );
    }

    const storageKeys = [
      ...read('src/ui/i18n/LocaleProvider.tsx').matchAll(/orbie\.[A-Za-z0-9._-]+/g),
    ].map((match) => match[0]);
    expect([...new Set(storageKeys)]).toEqual(['orbie.locale.v1']);
  });

  it('ships only the approved artwork and exact 18 catalog SVGs', () => {
    const excluded = [
      'charm-moonstar.glb', 'hero-custom-bag-charms.png', 'header.png', 'icon.png',
      'icon-card.png', 'cta-charm-left.png', 'cta-charm-right.png', 'katalog-ui.jpeg',
      'Connector_01.glb', 'Chain_01_50mm.glb', 'Chain_01_70mm.glb', 'Chain_02.glb',
      'connector-01-jump-ring.svg', 'TASK.md',
    ];
    for (const [path, content] of [...uiAndApplicationFiles, ['index.html', read('index.html')]]) {
      for (const token of excluded) expect(content, path).not.toContain(token);
    }
    expect(fileExists('TASK.md')).toBe(false);
    expect(fileExists('public/models/charm-moonstar.glb')).toBe(false);
    const webps = ['cta-charm-left.webp', 'cta-charm-right.webp', 'icon-card.webp'];
    const artwork = [...webps, 'header-nav.png', 'hero-custom-bag-charms.webp', 'icon-favicon-256.png'];
    expect(Object.keys(import.meta.glob('/public/image/*')).sort()).toEqual(
      artwork.map(path => `/public/image/${path}`).sort(),
    );
    expect(fileExists('public/favicon.svg')).toBe(true);
    for (const path of webps) {
      const bytes = readFileSync(resolve(ROOT, 'public/image', path));
      expect(bytes.length).toBeLessThan(200_000);
      expect(Array.from(bytes.slice(8, 12))).toEqual([87, 69, 66, 80]);
      // Extended WebP alpha flag.
      expect(bytes[20] & 0x10).toBe(0x10);
    }
    const expectedIcons = context.catalog.selectableCards.filter(product => !product.series || /-[fko]$/.test(product.id)).map(product => `/public/image/components/${product.id}.svg`);
    const paths = Object.keys(import.meta.glob('/public/image/components/*.svg')).sort();
    expect(paths).toEqual(expectedIcons.sort());
    expect(paths).toHaveLength(18);
  });

  it('keeps Google Fonts CDN links out of HTML and styles, using licensed self-hosted fonts', () => {
    const surfaces: ReadonlyArray<readonly [string, string]> = [
      ['index.html', read('index.html')],
      ...productionFiles,
    ];
    for (const [path, content] of surfaces) {
      expect(content, `${path} must not use Google Fonts CDN`).not.toMatch(
        /fonts\.(googleapis|gstatic)\.com/,
      );
    }
    const html = read('index.html');
    expect(html).toContain('favicon.svg');
    expect(html).toContain('ORBIÉ');
    expect(html).not.toContain('fonts.googleapis');
    const styles = read('src/styles.css');
    expect(styles).toContain('@import "tailwindcss";');
    expect(styles).toContain('.foundation-page');
    expect(styles).toContain('--font-sans');
    for (const [family, font] of [
      ['inter', 'inter-latin-wght-normal.woff2'],
      ['space-grotesk', 'space-grotesk-latin-wght-normal.woff2'],
    ]) {
      expect(styles).toContain(`url('./assets/fonts/${font}')`);
      expect(fileExists(`src/assets/fonts/${font}`)).toBe(true);
      expect(read(`src/assets/fonts/${family}-OFL.txt`)).toMatch(/SIL OPEN FONT LICENSE/i);
    }
  });

  it('keeps the application controller pure and free of React/DOM/storage/network imports', () => {
    const controller = read('src/application/studioController.ts');
    const imports = [...controller.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((match) => match[1]);
    expect(imports.length).toBeGreaterThan(0);
    for (const specifier of imports) {
      expect(specifier).toMatch(/^\.\.\/(?:domain\/|app\/designHistory$)/);
    }
    expect(controller).not.toMatch(/\b(window|document|localStorage|fetch|XMLHttpRequest)\b/);
    expect(controller).not.toMatch(/\bfrom\s+['"](react|three|react-dom)/);
    expect(productionPaths).toContain('src/application/studioController.ts');
    expect(uiAndApplicationFiles.some(([path]) => path.startsWith('src/application/'))).toBe(true);
  });

  it('removes physical-fit and checkout claims from migrated UI copy', () => {
    const forbiddenClaims = [
      'jamin ukuran fisik',
      'checkout aktif',
      'add to cart',
      'beli sekarang',
      'buy now',
    ];
    const copyFiles = ['src/ui/i18n/id.ts', 'src/ui/i18n/en.ts'];
    for (const path of copyFiles) {
      const content = read(path);
      for (const claim of forbiddenClaims) {
        expect(content, `${path} must not claim ${claim}`).not.toContain(claim);
      }
    }
    const id = read('src/ui/i18n/id.ts');
    expect(id).toContain('MVP-D06');
    expect(id).toContain('bukan klaim ukuran fisik');
    expect(id).toContain('bukan penawaran');
  });
});
