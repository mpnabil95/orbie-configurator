import type { PreviewCaptureHandle } from '../../scene/SceneAdapter';
import { isThumbnail } from '../../persistence/designRepository';

export function thumbnailSize(width: number, height: number): [number, number] {
  const scale = Math.min(1, 480 / Math.max(width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

export async function captureThumbnail(preview: PreviewCaptureHandle | null): Promise<string | null> {
  try {
    const png = preview?.capturePreview({ useDefaultView: true });
    if (!png?.startsWith('data:image/png;base64,')) return null;
    const image = new Image();
    image.src = png;
    await image.decode();
    if (image.naturalWidth === 0 || image.naturalHeight === 0) return null;
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = thumbnailSize(image.naturalWidth, image.naturalHeight);
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL('image/png');
    return isThumbnail(result) ? result : null;
  } catch {
    return null;
  }
}
