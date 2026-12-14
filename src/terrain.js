// Analytic terrain shared by the mesh, the vehicle simulation and the scatter.
// World: +Y up, the camera looks down -Z, the road climbs out of view behind a crest
// and curves toward the camera's lower left.

export const ROAD_HALF = 1.9; // half width of the dirt road (m)

// Road centre line as x = roadX(z). Curving so the car ends at a three-quarter angle.
const STOP_Z = 2.6, STOP_X = 0.95;
const C2 = -0.0085, C1 = -0.48 - 2 * C2 * STOP_Z;
const C0 = STOP_X - C1 * STOP_Z - C2 * STOP_Z * STOP_Z;
export const roadX = (z) => C0 + C1 * z + C2 * z * z;
export const roadDX = (z) => C1 + 2 * C2 * z;
export const STOP = { z: STOP_Z, x: STOP_X };

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Cheap value noise for off-road undulation and colour.
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Big hill: the road climbs ~5.5 m from the far valley to a lip, then eases down to the camera.
export function hill(z) {
  const climb = 5.6 / (1 + Math.exp(-(z + 15) / 3.6));
  const lip = 0.42 * Math.exp(-(((z + 4.2) / 3.4) ** 2));
  const settle = -0.018 * Math.max(0, z - 2) ** 1.5;
  return climb + lip + settle - 5.6;
}

// Road surface bumps: ridges across the road with a left/right phase difference so the
// body rolls as well as pitches, plus a few discrete hits (a rock, a washout, a rut).
export function bumps(x, z) {
  const lat = x - roadX(z);
  let b = 0.032 * Math.sin(z * 2.3 + lat * 1.4)
        + 0.016 * Math.sin(z * 4.1 - lat * 2.2 + 1.7)
        + 0.006 * Math.sin(z * 7.9 + lat * 3.1);
  b += 0.075 * Math.exp(-(((z + 9.5) / 0.45) ** 2)) * smooth(-1.6, 0.4, lat);     // rock under the left wheels
  b -= 0.06 * Math.exp(-(((z + 6.8) / 0.55) ** 2)) * smooth(0.6, -1.0, lat);       // washout on the right
  b += 0.05 * Math.exp(-(((z + 2.6) / 0.5) ** 2));                                 // crossing hump
  b += 0.045 * Math.exp(-(((z - 0.4) / 0.35) ** 2)) * smooth(-0.5, 1.2, lat);     // small lump before the stop
  b -= 0.04 * Math.exp(-(((z - 1.6) / 0.45) ** 2)) * smooth(0.4, -1.2, lat);      // pothole on the right
  b += 0.06 * Math.exp(-(((z - 6.5) / 0.5) ** 2));                                 // speed-bump hump past the mark
  b += 0.05 * Math.exp(-(((z - 10.5) / 0.4) ** 2)) * smooth(-1.2, 0.6, lat);
  // two-track ruts
  b -= 0.025 * (Math.exp(-(((Math.abs(lat) - 0.76) / 0.2) ** 2)));
  b += 0.01 * (noise(x * 3, z * 3) - 0.5);
  return b;
}

// Signed horizontal distance to the road centre (approximate, good enough for masks).
export function roadDist(x, z) {
  return (x - roadX(z)) / Math.sqrt(1 + roadDX(z) ** 2);
}

export function height(x, z) {
  const d = Math.abs(roadDist(x, z));
  const onRoad = 1 - smooth(ROAD_HALF - 0.4, ROAD_HALF + 1.2, d);
  // fields roll gently away from the road; a slight crown builds up at the verges
  const field = 0.35 * (noise(x * 0.12, z * 0.12) - 0.5) * 2 + 0.18 * (noise(x * 0.5 + 7, z * 0.5) - 0.5)
              - 0.0025 * Math.min(400, Math.max(0, d - 4) ** 2);
  const verge = 0.12 * smooth(ROAD_HALF - 0.2, ROAD_HALF + 0.8, d) * (1 - smooth(ROAD_HALF + 1.5, ROAD_HALF + 5, d));
  // past the valley the farmland rolls in long swells toward the mountains
  const far = smooth(-40, -140, z) * (5 * (noise(x * 0.018 + 4, z * 0.018) - 0.4) + 1.6 * (noise(x * 0.06, z * 0.06 + 9) - 0.5));
  return hill(z) + onRoad * bumps(x, z) + (1 - onRoad) * (field + verge) + far;
}
