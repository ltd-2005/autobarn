// A small sprung-body vehicle model. The path and speed are scripted (it is a hero shot,
// it has to stop on its mark) but everything the eye reads as "physical" is simulated:
// each wheel follows the ground, four spring-dampers carry the body in heave, pitch and
// roll, and braking / cornering load transfer act on the body through its centre of mass.
import { height, roadX, roadDX, STOP } from './terrain.js';

const G = 9.81;
export const CAR = {
  mass: 1650, pitchInertia: 2300, rollInertia: 620,
  k: 24000,            // spring rate per corner (N/m) – soft, old-car ride (~1.2 Hz)
  c: 1700,             // damper (N·s/m) – worn shocks, a little floaty
  bumpStop: 0.085, bumpK: 240000,
  cgHeight: 0.58,
  hubY: 0.2877, wheelR: 0.29, halfTrack: 0.7604, halfBase: 1.524,
};

// Arc-length table for the road centre line, sampled along z.
const Z0 = -26, Z1 = 34, N = 3000;
const zs = new Float64Array(N + 1), ss = new Float64Array(N + 1);
for (let i = 0, s = 0; i <= N; i++) {
  const z = Z0 + (Z1 - Z0) * (i / N);
  if (i) { const zp = zs[i - 1]; const dx = roadX(z) - roadX(zp), dz = z - zp; s += Math.hypot(dx, dz, 0); }
  zs[i] = z; ss[i] = s;
}
function zAtS(s) {
  let lo = 0, hi = N;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; (ss[m] < s ? (lo = m) : (hi = m)); }
  const t = (s - ss[lo]) / (ss[hi] - ss[lo] || 1);
  return zs[lo] + (zs[hi] - zs[lo]) * t;
}
function sAtZ(z) { const i = Math.round(((z - Z0) / (Z1 - Z0)) * N); return ss[Math.max(0, Math.min(N, i))]; }

export const START_Z = -24;
const S_START = sAtZ(START_Z), S_STOP = sAtZ(STOP.z);

// Speed plan: roll up the hill at cruise speed, then a firm stop with jerk-limited ramps.
const V0 = 8.2, BRAKE = 5.4, RAMP_IN = 0.22, V_RAMP = 1.1;
// Decel magnitude during the stop: ramps in over RAMP_IN seconds, and eases off in the last
// metre per second so the car doesn't slam, but not to zero, so it still rocks back on its springs.
function brakeDecel(t, v) {
  const up = Math.min(1, t / RAMP_IN);
  return BRAKE * up * (0.4 + 0.6 * Math.sqrt(Math.min(1, v / V_RAMP)));
}
const BRAKE_PLAN = (() => {
  let v = V0, d = 0, t = 0; const dt = 1 / 240;
  while (v > 0) { v = Math.max(0, v - brakeDecel(t, v) * dt); d += v * dt; t += dt; }
  return { T: t, dist: d };
})();

export class Vehicle {
  constructor() { this.reset(); }

  reset() {
    this.s = S_START; this.v = V0; this.a = 0; this.t = 0;
    this.braking = false; this.brakeT = 0; this.stopped = false;
    this.follow = false; this.sTarget = S_STOP;
    this.wheelSpin = 0; this.steer = 0;
    this.updateFrame();
    // start in static equilibrium on the ground under the wheels
    const g = this.groundUnderWheels(0, 0);
    const avg = g.reduce((a, b) => a + b, 0) / 4;
    this.Y = avg + CAR.wheelR; this.vY = 0;
    this.P = Math.atan2(((g[0] + g[1]) - (g[2] + g[3])) / 2, 2 * CAR.halfBase); this.vP = 0;
    this.R = Math.atan2(((g[0] + g[2]) - (g[1] + g[3])) / 2, 2 * CAR.halfTrack); this.vR = 0;
    this.prevWheelY = g.map(h => h + CAR.wheelR);
    this.wheelY = this.prevWheelY.slice();
  }

  // Path frame at the current arc length.
  updateFrame() {
    const z = zAtS(this.s);
    this.x = roadX(z); this.z = z;
    const dxdz = roadDX(z);
    this.heading = Math.atan2(dxdz, 1); // yaw about +Y; car's +Z axis points along travel
    const dz = 0.05, d2 = (roadDX(z + dz) - roadDX(z - dz)) / (2 * dz);
    this.curvature = d2 / Math.pow(1 + dxdz * dxdz, 1.5); // signed, per metre
  }

  // Ground heights under FL, FR, RL, RR (car-local x>0 is the car's left side).
  groundUnderWheels(P, R) {
    const c = Math.cos(this.heading), s = Math.sin(this.heading);
    const bz = CAR.halfBase * Math.cos(P), bx = CAR.halfTrack * Math.cos(R);
    const corners = [[bx, bz], [-bx, bz], [bx, -bz], [-bx, -bz]];
    this.wheelXZ = corners.map(([lx, lz]) => [this.x + lx * c + lz * s, this.z - lx * s + lz * c]);
    return this.wheelXZ.map(([wx, wz]) => height(wx, wz));
  }

  step(dt) {
    this.t += dt;
    let a = 0;
    if (this.follow) {
      // scroll-driven: a throttle/brake controller chases the target, so the body still
      // squats, dives and rocks; reversing works the same way
      const err = this.sTarget - this.s;
      a = Math.max(-6.5, Math.min(3.8, 2.6 * err - 2.9 * this.v));
      if (Math.abs(err) < 0.004 && Math.abs(this.v) < 0.05) { a = 0; this.v = 0; }
      this.v += a * dt;
      this.stopped = Math.abs(this.v) < 0.02 && Math.abs(err) < 0.01;
    } else {
      if (!this.braking && this.s >= S_STOP - BRAKE_PLAN.dist) { this.braking = true; this.brakeT = 0; }
      if (this.braking && !this.stopped) {
        a = -brakeDecel(this.brakeT, this.v); this.brakeT += dt;
        this.v = Math.max(0, this.v + a * dt);
        if (this.v === 0) { this.stopped = true; a = 0; }
      } else if (!this.braking) {
        // lugging up the climb: a touch of throttle squat that eases off over the crest
        a = 0.9 * Math.max(0, Math.min(1, (-this.z - 3) / 10));
      }
    }
    this.a = this.stopped ? 0 : a;
    const ds = this.v * dt;
    this.s += ds;
    this.wheelSpin += ds / CAR.wheelR;
    this.updateFrame();
    const targetSteer = Math.atan(2 * CAR.halfBase * this.curvature);
    this.steer += (targetSteer - this.steer) * Math.min(1, dt * 6);

    // unsprung: wheels ride the ground
    const g = this.groundUnderWheels(this.P, this.R);
    const wy = g.map(h => h + CAR.wheelR);
    const wv = wy.map((y, i) => (y - this.wheelY[i]) / dt);
    this.wheelY = wy;

    // sprung body: 4 spring-dampers
    const { k, c, mass, bumpStop, bumpK, halfBase, halfTrack, cgHeight } = CAR;
    const arm = [[halfTrack, halfBase], [-halfTrack, halfBase], [halfTrack, -halfBase], [-halfTrack, -halfBase]];
    let F = 0, Mp = 0, Mr = 0;
    const sp = Math.sin(this.P), sr = Math.sin(this.R), cp = Math.cos(this.P), cr = Math.cos(this.R);
    this.compression = [];
    for (let i = 0; i < 4; i++) {
      const [lx, lz] = arm[i];
      const yAtt = this.Y + lz * sp + lx * sr;
      const vAtt = this.vY + lz * cp * this.vP + lx * cr * this.vR;
      const e = wy[i] - yAtt; // >0: spring compressed beyond static
      let f = k * e + c * (wv[i] - vAtt) + (mass * G) / 4;
      if (Math.abs(e) > bumpStop) f += bumpK * (e - Math.sign(e) * bumpStop);
      this.compression.push(e);
      F += f; Mp += f * lz; Mr += f * lx;
    }
    // load transfer: braking pitches the nose down, cornering rolls the body outward
    const aLat = this.v * this.v * this.curvature;
    Mp += mass * this.a * cgHeight;
    Mr += mass * aLat * cgHeight;

    this.vY += (F / mass - G) * dt; this.Y += this.vY * dt;
    this.vP += (Mp / CAR.pitchInertia) * dt; this.P += this.vP * dt;
    this.vR += (Mr / CAR.rollInertia) * dt; this.R += this.vR * dt;

    // settle detection so the render loop can rest
    this.settled = this.stopped && Math.abs(this.vY) < 2e-4 && Math.abs(this.vP) < 2e-4 && Math.abs(this.vR) < 2e-4;
  }
}

export const PLAN = { V0, brake: BRAKE_PLAN, S_START, S_STOP, DRIVE_OFF: 17 };

// Final resting pose for the reduced-motion version: run the sim to rest, no rendering.
export function restingVehicle() {
  const v = new Vehicle();
  for (let i = 0; i < 240 * 30 && !v.settled; i++) v.step(1 / 240);
  return v;
}
