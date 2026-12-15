// Camera framing, kept free of three.js so the page can place the headline above the parked car
// before the 3D code has even downloaded.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ROOF = 1.32; // roof height of the parked car (m)

// `lift` 0..1: as the platform sinks the camera cranes up and tilts down to follow the car into the pit
export function cameraFor(aspect, lift = 0) {
  const narrow = clamp((1.5 - aspect) / 1.0, 0, 1);
  return {
    fov: 30 + narrow * 17,
    position: [0, 1.45 + narrow * 0.8 + lift * (1.2 - narrow * 0.6), 12 + narrow * 1.2 - lift * (6.6 + narrow * 0.4)],
    target: [0, 1.0 - narrow * 0.5 - lift * 3.6, -lift * 0.6],
  };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };

// Screen-space y (px from the top) of the parked car's roof.
export function roofScreenY(width, height) {
  const cam = cameraFor(width / height);
  const roof = [0, ROOF, 0];
  const f = norm(sub(cam.target, cam.position)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  const d = sub(roof, cam.position);
  const ndcY = dot(d, u) / (dot(d, f) * Math.tan((cam.fov * Math.PI) / 360));
  return ((1 - ndcY) / 2) * height;
}
