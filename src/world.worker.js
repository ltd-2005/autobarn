// Builds the hero's terrain, ground normal map, canopy textures, mountain ranges and forests off the
// main thread (see world-data.js), then hands the buffers back without copying.
import { buildWorldData } from './world-data.js';

self.onmessage = ({ data: { lowPower } }) => {
  const { data, transfer } = buildWorldData({ lowPower });
  self.postMessage(data, transfer);
};
