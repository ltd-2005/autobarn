// Builds the garage textures off the main thread (see garage-pixels.js).
import { garagePixels } from './garage-pixels.js';
self.onmessage = ({ data }) => {
  const t = garagePixels(data);
  self.postMessage(t, [t.paver.alb.buffer, t.paver.nrm.buffer, t.grime.d.buffer, t.wall.d.buffer]);
};
