/** Photo places in every inspection popup. Places without a photo say that it is coming. */
export const GALLERY_SIZE = 5;

export interface GalleryPhoto {
  readonly src: string;
  /** Set for LICHÉRA photos of one letter. */
  readonly letter?: string;
  /** A drawing of the product, shown until it has a real photo. */
  readonly illustration?: boolean;
}

/** Cover letter first, then numbered photos, then the other letters on sale from A to Z. */
export function licheraGallery(design: {
  readonly photos: Readonly<Record<string, string>>;
  readonly numberedPhotos: readonly string[];
}, offeredLetters: readonly string[], coverLetter: string): readonly GalleryPhoto[] {
  const ofLetter = (letter: string): GalleryPhoto[] =>
    offeredLetters.includes(letter) && design.photos[letter] ? [{ src: design.photos[letter], letter }] : [];
  return [
    ...ofLetter(coverLetter),
    ...design.numberedPhotos.map(src => ({ src })),
    ...Object.keys(design.photos).filter(letter => letter !== coverLetter).sort().flatMap(ofLetter),
  ].slice(0, GALLERY_SIZE);
}

/** Real photos when there are any, otherwise the drawing from the product card. */
export function productGallery(photos: readonly string[], illustration: string): readonly GalleryPhoto[] {
  return photos.length > 0 ? photos.slice(0, GALLERY_SIZE).map(src => ({ src })) : [{ src: illustration, illustration: true }];
}
