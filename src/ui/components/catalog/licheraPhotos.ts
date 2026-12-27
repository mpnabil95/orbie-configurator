import { LICHERA_DESIGN_IDS, LICHERA_LETTERS } from '../../../domain/controlledData';

/**
 * Real product photos, one square WebP per letter:
 *   src/assets/lichera/<design>/<LETTER>.webp   (for example dark-galaxy/A.webp)
 * Adding a file is enough: the letter slider picks it up at the next build. Letters without a file
 * show a "photo coming soon" tile, and a design without any photo gets no card in the catalog.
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
  readonly photos: Readonly<Record<string, string>>;
}

const photosBySlug = new Map<string, Record<string, string>>();
for (const [path, url] of Object.entries(files)) {
  const [slug, file] = path.split('/').slice(-2);
  const letter = file.replace('.webp', '');
  if (letter.length !== 1 || !LICHERA_LETTERS.includes(letter)) continue;
  photosBySlug.set(slug, { ...photosBySlug.get(slug), [letter]: url });
}

export const LICHERA_DESIGNS: readonly LicheraDesign[] = [...photosBySlug]
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([slug, photos]) => ({
    slug,
    photos,
    colorId: LICHERA_DESIGN_IDS.find(id => id === `lichera-${slug}`),
    coverLetter: photos[COVER_LETTERS[slug]] ? COVER_LETTERS[slug] : Object.keys(photos).sort()[0],
  }));
