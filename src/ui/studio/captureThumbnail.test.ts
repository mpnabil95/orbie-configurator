import { afterEach, expect, it, vi } from 'vitest';
import { captureThumbnail, thumbnailSize } from './captureThumbnail';

afterEach(() => vi.unstubAllGlobals());

it('fits the longest edge without enlarging thumbnails', () => {
  expect(thumbnailSize(960, 720)).toEqual([480, 360]);
  expect(thumbnailSize(720, 960)).toEqual([360, 480]);
  expect(thumbnailSize(20, 40)).toEqual([20, 40]);
});

it('captures afresh, uses PNG, and enforces the encoded size cap', async () => {
  const prefix = 'data:image/png;base64,';
  const capturePreview = vi.fn(() => prefix + 'AAAA');
  const toDataURL = vi.fn(() => prefix + 'A'.repeat(262_144 - prefix.length));
  const drawImage = vi.fn();
  const canvas = { width: 0, height: 0, toDataURL, getContext: () => ({ drawImage }) };
  vi.stubGlobal('Image', class {
    naturalWidth = 960;
    naturalHeight = 540;
    decode() { return Promise.resolve(); }
  });
  vi.stubGlobal('document', { createElement: () => canvas });
  expect((await captureThumbnail({ capturePreview }))?.length).toBe(262_144);
  expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 480, 270);
  expect(toDataURL).toHaveBeenCalledWith('image/png');
  toDataURL.mockReturnValueOnce(prefix + 'A'.repeat(262_144));
  expect(await captureThumbnail({ capturePreview })).toBeNull();
  expect(capturePreview).toHaveBeenCalledTimes(2);
  expect(capturePreview).toHaveBeenNthCalledWith(1, { useDefaultView: true });
  expect(capturePreview).toHaveBeenNthCalledWith(2, { useDefaultView: true });
  expect(await captureThumbnail(null)).toBeNull();
  capturePreview.mockImplementationOnce(() => { throw new Error('capture failed'); });
  expect(await captureThumbnail({ capturePreview })).toBeNull();
});
