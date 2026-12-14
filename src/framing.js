// Camera framing, kept free of three.js so the page can place the headline against the
// parked car's roofline before the 3D code has even downloaded.
import { CAR } from './vehicle.js';

// Where the car comes to rest on its mark. Simulating the drive to find it takes up to 7,200 physics
// steps, which held up the first paint, so the result is stored here; scripts/check-rest.mjs re-runs
// the simulation before every build and fails if the car's stopping point has changed.
export const RESTING = { x: 0.941980221154755, Y: 0.20923642854573585, z: 2.6167029321827604 };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function cameraFor(aspect) {
  const narrow = clamp((1.5 - aspect) / 1.0, 0, 1);
  // mid widths (small laptops): pan so the parked car sits right of the intro card
  const mid = clamp((1.75 - aspect) / 0.35, 0, 1) * (1 - narrow);
  return {
    fov: 28 + narrow * 16 + mid * 2,
    position: [-0.1 + narrow * 0.7 - mid * 0.6, 1.0 + narrow * 0.15, 9.6 + narrow * 2.6],
    target: [-0.5 + narrow * 1.6 - mid * 0.9, 1.42 - narrow * 0.55, -1],
  };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };

// Screen-space y (px from the top) of the parked car's roof.
export function roofScreenY(width, height) {
  const rest = RESTING;
  const cam = cameraFor(width / height);
  const roof = [rest.x, rest.Y - CAR.hubY + 1.3, rest.z];
  const f = norm(sub(cam.target, cam.position)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  const d = sub(roof, cam.position);
  const ndcY = dot(d, u) / (dot(d, f) * Math.tan((cam.fov * Math.PI) / 360));
  return ((1 - ndcY) / 2) * height;
}
