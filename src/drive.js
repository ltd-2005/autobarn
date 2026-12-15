// The drive-in: the car rolls in from the right, brakes onto the lift platform and stops dead on its
// centre, then the platform turns it to a three-quarter view. Path and speed are scripted (it has to
// stop on its mark), but the body sits on springs, so it dives under braking and rocks back.
export const CAR = { mass: 1650, pitchInertia: 2300, k: 24000, c: 1700, cgHeight: 0.58, hubY: 0.2877, wheelR: 0.29, halfBase: 1.524 };

export const X0 = 15;          // start, metres right of the platform centre
export const HEADING = -Math.PI / 2; // driving toward -x
export const TURN = 0.93;      // the platform's turn once the car is parked (radians)
const V0 = 6.2, BRAKE = 4.4, RAMP_IN = 0.22, V_RAMP = 1.0;
const TURN_DELAY = 0.5, TURN_T = 2.6;

function brakeDecel(t, v) { return BRAKE * Math.min(1, t / RAMP_IN) * (0.4 + 0.6 * Math.sqrt(Math.min(1, v / V_RAMP))); }
const BRAKE_DIST = (() => { let v = V0, d = 0, t = 0; const dt = 1 / 240; while (v > 0) { v = Math.max(0, v - brakeDecel(t, v) * dt); d += v * dt; t += dt; } return d; })();
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class Drive {
  constructor() { this.reset(); }
  reset() {
    this.s = 0; this.v = V0; this.a = 0; this.braking = false; this.bt = 0; this.parked = false; this.pt = 0;
    this.P = 0; this.vP = 0; this.spin = 0; this.turn = 0; this.settled = false;
  }
  get x() { return X0 - this.s; }
  step(dt) {
    let a = 0;
    if (!this.parked) {
      if (!this.braking && this.s >= X0 - BRAKE_DIST) { this.braking = true; this.bt = 0; }
      if (this.braking) {
        a = -brakeDecel(this.bt, this.v); this.bt += dt;
        this.v = Math.max(0, this.v + a * dt);
        if (this.v === 0) { this.parked = true; a = 0; this.s = X0; }
      }
      this.s += this.v * dt; this.spin += (this.v * dt) / CAR.wheelR;
      if (this.parked) this.s = X0;
    } else {
      this.pt += dt;
      this.turn = TURN * ease(Math.min(1, Math.max(0, (this.pt - TURN_DELAY) / TURN_T)));
    }
    this.a = a;
    // pitch on the springs: braking load transfer dives the nose, then it rocks back
    const kP = 4 * CAR.k * CAR.halfBase ** 2, cP = 4 * CAR.c * CAR.halfBase ** 2;
    const M = -kP * this.P - cP * this.vP + CAR.mass * a * CAR.cgHeight;
    this.vP += (M / CAR.pitchInertia) * dt; this.P += this.vP * dt;
    this.settled = this.parked && this.pt > TURN_DELAY + TURN_T && Math.abs(this.vP) < 2e-4 && Math.abs(this.P) < 2e-4;
  }
}

// Final pose for reduced motion and the poster.
export function parkedDrive() {
  const d = new Drive();
  for (let i = 0; i < 240 * 20 && !d.settled; i++) d.step(1 / 240);
  return d;
}
