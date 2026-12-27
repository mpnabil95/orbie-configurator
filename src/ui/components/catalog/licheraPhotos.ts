import { LICHERA_DESIGN_IDS, LICHERA_LETTERS } from '../../../domain/controlledData';

/**
 * Real product photos, square WebP files:
 *   src/assets/lichera/<design>/<LETTER>.webp   one letter, for example dark-galaxy/A.webp
 *   src/assets/lichera/<design>/<1-5>.webp      any other photo of the design
 * Adding a file is enough: the inspection popup picks it up at the next build, in the order of
 * licheraGallery. A design without a letter photo gets no card in the catalog.
 * See src/assets/CARA-TAMBAH-FOTO.md.
 */
const files = import.meta.glob<string>('../../../assets/lichera/*/*.webp', {
  eager: true, query: '?url', import: 'default',
});

/** The photo each card opens with. Without an entry, the first letter that has a photo is used. */
const COVER_LETTERS: Readonly<Record<string, string>> = {
  'dark-galaxy': 'G',
  'dreamy-cloud': 'C',
  frozen: 'X',
  'golden-crystal': 'Q',
  'mystic-smoke': 'S',
};

export interface LicheraDesign {
  /** Folder name of the photos. */
  readonly slug: string;
  /** Catalog color of the letters in this design; undefined while the catalog and 3D models lack it. */
  readonly colorId: string | undefined;
  readonly coverLetter: string;
  /** By letter; the cards use these too. */
  readonly photos: Readonly<Record<string, string>>;
  /** In file number order; only for the inspection popup. */
  readonly numberedPhotos: readonly string[];
}

const photosBySlug = new Map<string, Record<string, string>>();
const numberedBySlug = new Map<string, string[]>();
for (const [path, url] of Object.entries(files).sort(([left], [right]) => left.localeCompare(right))) {
  const [slug, file] = path.split('/').slice(-2);
  const letter = file.replace('.webp', '');
  if (/^[1-5]$/.test(letter)) numberedBySlug.set(slug, [...numberedBySlug.get(slug) ?? [], url]);
  if (letter.length !== 1 || !LICHERA_LETTERS.includes(letter)) continue;
  photosBySlug.set(slug, { ...photosBySlug.get(slug), [letter]: url });
}

export const LICHERA_DESIGNS: readonly LicheraDesign[] = [...photosBySlug]
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([slug, photos]) => ({
    slug,
    photos,
    numberedPhotos: numberedBySlug.get(slug) ?? [],
    colorId: LICHERA_DESIGN_IDS.find(id => id === `lichera-${slug}`),
    coverLetter: photos[COVER_LETTERS[slug]] ? COVER_LETTERS[slug] : Object.keys(photos).sort()[0],
  }));
