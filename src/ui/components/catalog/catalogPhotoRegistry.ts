import { LICHERA_DESIGN_IDS, LICHERA_LETTERS, type LicheraDesignId } from '../../../domain/controlledData';
import type { Locale } from '../../i18n';

export interface CatalogPhoto {
  readonly src: string;
  readonly badgeId: string;
  readonly badgeEn: string;
  readonly altId?: string;
  readonly altEn?: string;
  /** Identifies the letter whose price and 3D model accompany a resin photo. */
  readonly letter?: string;
}

export interface PublicCatalogPhoto extends Omit<CatalogPhoto, 'src'> {
  readonly file: string;
}

const regularEntries = {
  // Add files to public/image/catalog/ as <productId>-<colorId>.webp,
  // e.g. base-02-round-spring-ring-hitam.webp, then register the file and badges here.
  'base-01-star-ring': [],
  'base-02-round-spring-ring': [],
  'base-03-heart-carabiner': [],
  'base-04-lobster-clasp': [],
  'connector-01-jump-ring-10mm': [],
  'connector-01-jump-ring-6mm': [],
  'connector-02-figure-8': [],
  'connector-03-split-ring': [],
  'chain-01-metal-extender-4link': [],
  'chain-01-metal-extender-50mm': [],
  'chain-01-metal-extender-70mm': [],
  'chain-02-plastic-oval': [],
  'charm-01-double-starburst': [],
  'charm-02-crescent-moon-star': [],
  'charm-03-mini-star': [],
} satisfies Record<string, readonly PublicCatalogPhoto[]>;

const resinEntries: Partial<Record<LicheraDesignId, readonly PublicCatalogPhoto[]>> = {
  // Future photo: public/image/catalog/lichera-jasmine-lumire-a.webp.
  'lichera-jasmine-lumire': [],
};

const catalogFiles = new Set(Object.keys(import.meta.glob('/public/image/catalog/*.webp'))
  .map(path => path.slice('/public/image/catalog/'.length)));

export function resolvePublicCatalogPhotos(
  entries: readonly PublicCatalogPhoto[], files: ReadonlySet<string> = catalogFiles,
): readonly CatalogPhoto[] {
  return entries.flatMap(({ file, ...entry }) => files.has(file)
    ? [{ ...entry, src: `${import.meta.env.BASE_URL}image/catalog/${file}` }] : []);
}

const regularFiles = import.meta.glob<string>('../../../assets/produk/*/[1-5].webp', {
  eager: true, query: '?url', import: 'default',
});
const resinFiles = import.meta.glob<string>('../../../assets/lichera/*/*.webp', {
  eager: true, query: '?url', import: 'default',
});
const registry = new Map<string, readonly CatalogPhoto[]>(
  Object.entries(regularEntries).map(([id, entries]) => [id, resolvePublicCatalogPhotos(entries)]),
);

function append(id: string, photo: CatalogPhoto) {
  registry.set(id, [...catalogPhotos(id), photo]);
}

for (const [path, src] of Object.entries(regularFiles).sort()) {
  const [id] = path.split('/').slice(-2);
  append(id, { src, badgeId: '', badgeEn: '' });
}

const covers: Partial<Record<LicheraDesignId, string>> = {
  'lichera-dark-galaxy': 'G',
  'lichera-dreamy-cloud': 'C',
  'lichera-frozen': 'X',
  'lichera-golden-crystal': 'Q',
  'lichera-mystic-smoke': 'S',
};

export interface LicheraDesign {
  readonly slug: string;
  readonly colorId: LicheraDesignId;
}

export const LICHERA_DESIGNS: readonly LicheraDesign[] = [...LICHERA_DESIGN_IDS].sort().map(colorId => {
  const slug = colorId.slice('lichera-'.length);
  registry.set(colorId, resolvePublicCatalogPhotos(resinEntries[colorId] ?? []));
  for (const [path, src] of Object.entries(resinFiles).sort()) {
    const [folder, file] = path.split('/').slice(-2);
    if (folder !== slug) continue;
    const stem = file.slice(0, -'.webp'.length);
    if (/^[1-5]$/.test(stem)) append(colorId, { src, badgeId: '', badgeEn: '' });
    else if (stem.length === 1 && LICHERA_LETTERS.includes(stem)) append(colorId, {
      src, letter: stem, badgeId: `Huruf ${stem}`, badgeEn: `Letter ${stem}`,
      altId: `Foto charm {name} huruf ${stem}`, altEn: `Photo of the {name} charm, letter ${stem}`,
    });
  }
  return { slug, colorId };
});

export function catalogPhotos(id: string): readonly CatalogPhoto[] {
  return registry.get(id) ?? [];
}

/** Use the preferred cover, or the first photographed letter on sale, ahead of other photos. */
export function resinPhotos(id: LicheraDesignId, offeredLetters: readonly string[]): readonly CatalogPhoto[] {
  const photos = catalogPhotos(id).filter(photo => !photo.letter || offeredLetters.includes(photo.letter));
  const cover = photos.find(photo => photo.letter && photo.letter === covers[id]) ?? photos.find(photo => photo.letter);
  return cover ? [cover, ...photos.filter(photo => photo !== cover)] : photos;
}

export function catalogPhotoAlt(photo: CatalogPhoto, locale: Locale, name: string): string {
  return (locale === 'id' ? photo.altId : photo.altEn)?.replaceAll('{name}', () => name) ?? name;
}
