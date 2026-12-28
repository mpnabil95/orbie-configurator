/**
 * Bespoke multi-tone resin swatches for the LICHÉRA motif chips.
 * Keyed by catalog color slug (with or without the `lichera-` prefix) so new
 * catalog colors fall back to a clean generic resin gradient.
 */
const MOTIF_SWATCHES: Readonly<Record<string, string>> = {
  'dark-galaxy':
    'radial-gradient(circle at 28% 24%, rgb(255 255 255 / 0.9) 0 7%, transparent 21%), linear-gradient(128deg, #070b24 0%, #101d4a 34%, #1f7fa8 46%, #2cc6e0 55%, #122456 68%, #060a1c 100%)',
  'black-forest':
    'radial-gradient(circle at 30% 24%, rgb(226 255 235 / 0.5) 0 6%, transparent 19%), linear-gradient(140deg, #0b0d0c 0%, #101a14 42%, #1d3a2a 66%, #0a0e0c 100%)',
  'broken-crystal':
    'radial-gradient(circle at 34% 26%, #ffffff 0 8%, transparent 23%), linear-gradient(125deg, #1b1e24 0%, #2b313c 30%, #d7e7f5 48%, #7c8ca0 56%, #20242c 72%, #12151a 100%)',
  'mystic-veil':
    'radial-gradient(circle at 32% 28%, rgb(255 255 255 / 0.34) 0 6%, transparent 21%), linear-gradient(145deg, #0c0b1a 0%, #1b1636 42%, #5b3fa6 66%, #9272d8 82%, #141127 100%)',
  'mystic-smoke':
    'radial-gradient(circle at 32% 26%, #ffffff 0 10%, transparent 29%), linear-gradient(135deg, #f4f7fa 0%, #b9c6d4 34%, #7f8fa3 54%, #d7e0ea 74%, #909fb2 100%)',
  'jasmine-lumire':
    'radial-gradient(circle at 30% 26%, #ffffff 0 12%, transparent 31%), linear-gradient(135deg, #fffdf6 0%, #f7efdc 38%, #e9d9b6 62%, #fffaf0 100%)',
  'golden-flower':
    'radial-gradient(circle at 28% 24%, #fff7cf 0 10%, transparent 27%), linear-gradient(135deg, #f6d77a 0%, #e0a93c 38%, #b97718 60%, #f8e3a0 100%)',
  'golden-crystal':
    'radial-gradient(circle at 30% 24%, #fff1c9 0 10%, transparent 27%), linear-gradient(135deg, #f7b3c8 0%, #e88ca8 40%, #f2c46d 68%, #e6a06f 100%)',
  'dreamy-cloud':
    'radial-gradient(circle at 30% 26%, #ffffff 0 12%, transparent 33%), linear-gradient(140deg, #7fe1e8 0%, #2fa4b5 40%, #bfeff3 68%, #f4ffff 100%)',
  'violet-allure':
    'radial-gradient(circle at 30% 24%, rgb(255 255 255 / 0.68) 0 9%, transparent 26%), linear-gradient(135deg, #c4a2ff 0%, #9333ea 46%, #6a1fb5 68%, #b688ff 100%)',
  frozen:
    'radial-gradient(circle at 30% 24%, #ffffff 0 12%, transparent 31%), linear-gradient(135deg, #dff7ff 0%, #6bbbe6 42%, #3d8fc7 64%, #eafcff 100%)',
};

const FALLBACK_SWATCH =
  'radial-gradient(circle at 30% 24%, rgb(255 255 255 / 0.75) 0 9%, transparent 26%), conic-gradient(from 140deg at 35% 30%, #f6f7fc, #bda9ff, #83e7f2, #ff72b6, #f6f7fc)';

export function motifSlug(colorId: string): string {
  return colorId.replace(/^lichera-/, '').toLowerCase();
}

export function motifSwatch(colorId: string): string {
  return MOTIF_SWATCHES[motifSlug(colorId)] ?? FALLBACK_SWATCH;
}
