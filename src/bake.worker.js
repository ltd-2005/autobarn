// Bakes page textures off the main thread and returns finished PNG blobs: the concrete mottle and
// the halftone photo placeholders. Needs OffscreenCanvas; bake.js falls back to the page without it.
import { drawHalftone } from './halftone.js';
import { mottlePixels } from './texture-pixels.js';

self.onmessage = async ({ data: { id, kind, args } }) => {
  try {
    let cv;
    if (kind === 'halftone') {
      const { W, H, slot, colors } = args;
      cv = new OffscreenCanvas(W, H); drawHalftone(cv.getContext('2d'), W, H, slot, colors);
    } else if (kind === 'mottle') {
      const { w, h } = args;
      cv = new OffscreenCanvas(w, h); cv.getContext('2d').putImageData(new ImageData(mottlePixels(w, h), w, h), 0, 0);
    }
    self.postMessage({ id, blob: await cv.convertToBlob({ type: 'image/png' }) });
  } catch (e) { self.postMessage({ id, error: String(e) }); }
};
