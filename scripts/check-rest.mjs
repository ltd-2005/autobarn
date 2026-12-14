// The headline is placed against the parked car's roof using a stored resting position (src/framing.js),
// so the page doesn't simulate the whole drive before its first paint. This re-runs the simulation and
// fails the build if the stored position no longer matches (for example after a change to the road or
// the suspension). Fix by pasting the printed values into RESTING.
import { restingVehicle } from '../src/vehicle.js';
import { RESTING } from '../src/framing.js';
const r = restingVehicle(), now = { x: r.x, Y: r.Y, z: r.z };
const off = Math.max(...Object.keys(now).map((k) => Math.abs(now[k] - RESTING[k])));
if (off > 1e-6) { console.error(`src/framing.js RESTING is out of date. Use: ${JSON.stringify(now)}`); process.exit(1); }
console.log('resting position ok');
