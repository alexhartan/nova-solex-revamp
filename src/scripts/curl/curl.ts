import { Orb } from '../orb/orb';
import { mix, smoothstep } from '../scene/math';
import { DESIGN_HEIGHT, DESIGN_WIDTH, X_END, X_START } from '../waves/data';
import { FLIGHT_SECONDS, Flight, MAX_RIDGES, NODES, noise, type Ridge } from '../waves/flight';

const TAU = Math.PI * 2;
const STEP = 1 / (NODES - 1);
const NEARBY = 3;
const NARROWEST = 0.62;

// Share of the line that lands on the upper right of the ring. The rest wraps around both sides.
const ANCHOR = 0.36;
const ANCHOR_VARIETY = 0.2;
const LANDING = 0.3;
const LANDING_VARIETY = 0.5;
const OVERLAP = 0.24;
const TAPER = OVERLAP / (1 + OVERLAP);
const TAPER_IN = 0.16;
const TAIL_LAG = 0.55;
const OUTERMOST = 0.34;
const INNERMOST = -0.3;
const GATHER = 1.7;
const GATHERED = 0.35;
const CLOSED = 0.92;

const EXPOSURE = 0.32;
const RIM_START = 0.5;
const RIM_END = 0.98;
const FADE_START = 0.66;
const FADE_END = 1;

const ease = (value: number) => {
  const t = Math.min(Math.max(value, 0), 1);
  return t * t * t * (t * (6 * t - 15) + 10);
};

export class Curl extends Orb {
  readonly flight = new Flight();
  readonly places = new Float32Array(MAX_RIDGES * NODES * 4);
  readonly sides = new Float32Array(MAX_RIDGES * NODES * 4);
  private slopes = new Float32Array(NODES);
  private turns = new Float32Array(NODES);
  private lengths = new Float32Array(NODES);
  private bends = new Float32Array(NODES);

  get reference() {
    return Math.max(this.width / DESIGN_WIDTH, NARROWEST);
  }

  get strength() {
    return mix(1, EXPOSURE, smoothstep(0.1, 0.6, this.journey)) * (1 - smoothstep(FADE_START, FADE_END, this.journey)) ** 2;
  }

  override resize(width: number, height: number, horizon: number, runway: number) {
    this.flight.tilt.resize(width, height);
    super.resize(width, height, horizon, runway);
  }

  override advance(step: number) {
    this.flight.advance(step);
    super.advance(step);
  }

  protected override pose() {
    super.pose();
    const { berth } = this;
    this.radius = berth.radius;
    this.middle = berth.x;
    this.apex = berth.y - berth.radius;
    this.unit = this.scale * (berth.radius / this.restingRadius) ** 0.55;
    this.wrap = smoothstep(RIM_START, RIM_END, this.journey);
    this.line = this.sky = this.wrap;
    this.spread = 2.6;
    this.source = this.lean * 1.2;
    this.hideSun();
  }

  write() {
    const frame = this.flight.tilt.frame(0);
    this.flight.ridges.forEach((ridge, row) => this.writeStrand(ridge, row, frame));
  }

  private writeStrand({ age, index }: Ridge, row: number, { angle, scaleX, scaleY }: { angle: number; scaleX: number; scaleY: number }) {
    const { berth, bends, flight, height, journey, lengths, places, sides, slopes, turns, width } = this;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const progress = age / FLIGHT_SECONDS;
    const side = 1 - 2 * progress;
    const phase = Math.min(journey / CLOSED, 1);
    const settled = ease(phase);
    const ring = berth.radius * (1 + mix(1, GATHERED, settled) * (side > 0 ? OUTERMOST : INNERMOST) * Math.abs(side) ** GATHER);
    const sweep = TAU * (1 + OVERLAP);
    const anchor = Math.round((ANCHOR + ANCHOR_VARIETY * (noise(index, 5) - 0.5)) * (NODES - 1));
    const landing = angle + LANDING + LANDING_VARIETY * (noise(index, 11) - 0.5);
    const first = row * NODES * 4;
    const stepX = (X_END - X_START) * STEP * scaleX;
    const heightAt = (n: number) => flight.nodes[first + n * 4]!;

    for (let n = 0; n < NODES; n++) {
      const rise = n < NODES - 1 ? (heightAt(n + 1) - heightAt(n)) * scaleY : (heightAt(n) - heightAt(n - 1)) * scaleY;
      const away = Math.abs(n - anchor) * STEP;
      const bend = ease(phase * (1 + TAIL_LAG) - TAIL_LAG * away);
      bends[n] = bend;
      slopes[n] = Math.atan2(rise, stepX);
      turns[n] = mix(angle + slopes[n]!, landing, bend);
      lengths[n] = mix(Math.hypot(rise, stepX), sweep * ring * STEP, bend);
    }

    const across = X_START + anchor * STEP * (X_END - X_START) - DESIGN_WIDTH / 2;
    const down = heightAt(anchor) - DESIGN_HEIGHT / 2;
    const startX = width / 2 + cos * across * scaleX - sin * down * scaleY;
    const startY = height / 2 + sin * across * scaleX + cos * down * scaleY;
    const anchorX = mix(startX, berth.x + ring * Math.sin(landing), settled);
    const anchorY = mix(startY, berth.y - ring * Math.cos(landing), settled);
    const tapering = smoothstep(0, TAPER_IN, journey);

    const place = (n: number, x: number, y: number, turn: number) => {
      const at = first + n * 4;
      const facing = turn - (1 - bends[n]!) * slopes[n]!;
      const end = Math.min(n, NODES - 1 - n) * STEP;
      places[at] = x;
      places[at + 1] = y;
      places[at + 2] = flight.nodes[at + 2]!;
      places[at + 3] = flight.nodes[at + 3]!;
      sides[at] = -Math.sin(facing);
      sides[at + 1] = Math.cos(facing);
      sides[at + 3] = mix(1, smoothstep(0, TAPER, end), tapering);
    };

    for (const direction of [1, -1]) {
      let x = anchorX;
      let y = anchorY;
      let wound = 0;
      for (let n = anchor; n >= 0 && n < NODES; n += direction) {
        const turn = turns[n]! + wound;
        place(n, x, y, turn);
        const half = (direction * bends[n]! * sweep * STEP) / 2;
        x += direction * Math.cos(turn + half) * lengths[n]!;
        y += direction * Math.sin(turn + half) * lengths[n]!;
        wound += 2 * half;
      }
    }

    for (let n = 0; n < NODES; n++) {
      const left = first + Math.max(n - 1, 0) * 4;
      const right = first + Math.min(n + 1, NODES - 1) * 4;
      const turning = sides[left]! * sides[right + 1]! - sides[left + 1]! * sides[right]!;
      const distance = Math.hypot(places[right]! - places[left]!, places[right + 1]! - places[left + 1]!);
      bends[n] = turning / Math.max(distance, 1e-6);
    }
    for (let n = 0; n < NODES; n++) {
      let tightest = 0;
      for (let near = Math.max(n - NEARBY, 0); near <= Math.min(n + NEARBY, NODES - 1); near++) {
        if (Math.abs(bends[near]!) > Math.abs(tightest)) tightest = bends[near]!;
      }
      sides[first + n * 4 + 2] = 1 / (Math.abs(tightest) < 1e-6 ? 1e-6 : tightest);
    }
  }
}
