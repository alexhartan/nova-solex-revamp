import { Orb } from '../orb/orb';
import { mix, smoothstep } from '../scene/math';
import { AXIS_SLOPE, DESIGN_HEIGHT, DESIGN_WIDTH, X_END, X_START } from '../waves/data';
import { FLIGHT_SECONDS, Flight, MAX_RIDGES, NODES, noise, type Ridge } from '../waves/flight';

const TAU = Math.PI * 2;
const STEP = 1 / (NODES - 1);
const SPAN = X_END - X_START;
const NEARBY = 3;
const NARROWEST = 0.62;

// All lines share one stream that bends into the orb. A line is only an offset from it, so the bundle stays together.
const ANCHOR = NODES / 2;
const SPARE = NODES / 2;
const STREAM_NODES = NODES + 2 * SPARE;
const STREAM_X = 760;
const STREAM_Y = 420;
const OVERLAP = 0.24;
const SWEEP = TAU * (1 + OVERLAP);
const CLOSED = 0.92;
const BEND_REST = 2.3;
const TAIL_LAG = 0.3;
const LANDING = 0.1;
const LEVEL_REST = 3;

// The ring holds the center of the screen first and only moves left while it closes.
const LIFTED = 0.33;
const HEIGHT = 0.52;
const LEFT_EASE = 4.4;
const LEFT_REST = 1.75;

const GATHER_REST = 4.5;
const BAND = 0.17;
const BAND_END = 0.04;
const WEAVE = 0.09;
const SQUARED = 0.12;

const TAPER = OVERLAP / (1 + OVERLAP);
const TAPER_OPEN = 0.3;
const TRIM = 0.1;
const FREED = 0.16;
const SHUT_START = 0.25;
const SHUT_END = 0.6;

const EXPOSURE = 0.48;
const SOFTNESS = 0.55;
const EXPOSED = 0.5;
const RIM_START = 0.5;
const RIM_END = 0.98;
const FADE_START = 0.5;
const FADE_END = 1;

const easeOut = (value: number, rest: number) => 1 - (1 - Math.min(Math.max(value, 0), 1)) ** rest;

export class Curl extends Orb {
  readonly flight = new Flight();
  readonly places = new Float32Array(MAX_RIDGES * NODES * 4);
  readonly sides = new Float32Array(MAX_RIDGES * NODES * 4);
  private stream = new Float32Array(STREAM_NODES * 3);
  private bends = new Float32Array(NODES);
  private pace = 1;
  private tightness = 0;

  get reference() {
    return Math.max(this.width / DESIGN_WIDTH, NARROWEST);
  }

  get strength() {
    return mix(1, EXPOSURE, smoothstep(0, EXPOSED, this.journey)) * (1 - smoothstep(FADE_START, FADE_END, this.journey)) ** 2;
  }

  get softness() {
    return mix(1, SOFTNESS, smoothstep(0, EXPOSED, this.journey));
  }

  private get phase() {
    return Math.min(this.journey / CLOSED, 1);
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
    this.bendStream();
    this.unit = this.scale * (this.berth.radius / this.restingRadius) ** 0.55;
    this.wrap = smoothstep(RIM_START, RIM_END, this.journey);
    this.line = this.sky = this.wrap;
    this.spread = 2.6;
    this.source = this.lean * 1.2;
    this.hideSun();
  }

  private bendStream() {
    const { berth, height, journey, phase, stream, width } = this;
    const { angle, scaleX, scaleY } = this.flight.tilt.frame(0);
    const slant = Math.atan2(AXIS_SLOPE * scaleY, scaleX);
    const pace = STEP * mix(SPAN * Math.hypot(scaleX, AXIS_SLOPE * scaleY), SWEEP * berth.radius, smoothstep(0, 1, phase));
    const bendAt = (away: number) => easeOut(phase * (1 + TAIL_LAG) - TAIL_LAG * away ** 2, BEND_REST) * SWEEP * STEP;
    const tightness = bendAt(0) / pace;
    const radius = 1 / Math.max(tightness, 1e-6);
    const landing = angle + mix(slant, LANDING, easeOut(phase, LEVEL_REST));

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const anchorX = X_START + ANCHOR * STEP * SPAN;
    const across = (anchorX - DESIGN_WIDTH / 2) * scaleX;
    const down = (STREAM_Y + AXIS_SLOPE * (anchorX - STREAM_X) - DESIGN_HEIGHT / 2) * scaleY;
    const centerX = mix(width / 2, berth.x, 1 - (1 - journey ** LEFT_EASE) ** LEFT_REST);
    const centerY = mix(height * HEIGHT, berth.y, smoothstep(0, 1, journey));
    const lifted = smoothstep(0, LIFTED, journey);
    const startX = mix(width / 2 + cos * across - sin * down, centerX + radius * Math.sin(landing), lifted);
    const startY = mix(height / 2 + sin * across + cos * down, centerY - radius * Math.cos(landing), lifted);

    for (const direction of [1, -1]) {
      let x = startX;
      let y = startY;
      let turn = landing;
      for (let n = ANCHOR; n >= -SPARE && n < NODES + SPARE; n += direction) {
        const at = (n + SPARE) * 3;
        stream[at] = x;
        stream[at + 1] = y;
        stream[at + 2] = turn;
        const half = (direction * bendAt(2 * (n - ANCHOR) * STEP)) / 2;
        x += direction * Math.cos(turn + half) * pace;
        y += direction * Math.sin(turn + half) * pace;
        turn += 2 * half;
      }
    }
    this.pace = pace;
    this.tightness = tightness;
    this.radius = radius;
    this.middle = startX - radius * Math.sin(landing);
    this.apex = startY + radius * Math.cos(landing) - radius;
  }

  write() {
    const { scaleX, scaleY } = this.flight.tilt.frame(0);
    this.flight.ridges.forEach((ridge, row) => this.writeStrand(ridge, row, scaleX, scaleY));
  }

  private writeStrand({ age, index }: Ridge, row: number, scaleX: number, scaleY: number) {
    const { bends, flight, journey, pace, phase, places, radius, sides, stream, tightness } = this;
    const slant = Math.atan2(AXIS_SLOPE * scaleY, scaleX);
    const gathered = easeOut(phase, GATHER_REST);
    const loose = (1 - gathered) * scaleY;
    const offset = radius * gathered * mix(BAND, BAND_END, smoothstep(0.2, 0.9, phase)) * ((2 * age) / FLIGHT_SECONDS - 1);
    const orbit = radius * gathered * WEAVE * (1 - smoothstep(0.45, 0.95, phase));
    const heading = TAU * noise(index, 13);
    const shiftX = orbit * Math.cos(heading);
    const shiftY = orbit * Math.sin(heading);
    const freed = easeOut(journey / FREED, 2);
    const open = freed * (1 - smoothstep(SHUT_START, SHUT_END, journey));
    const taper = Math.max(mix(TAPER * freed, TAPER_OPEN, open), 1e-6);
    const trimStart = TRIM * noise(index, 17) * open;
    const trimEnd = TRIM * noise(index, 19) * open;
    const first = row * NODES * 4;

    for (let n = 0; n < NODES; n++) {
      const at = first + n * 4;
      const drop = (flight.nodes[at]! - STREAM_Y - AXIS_SLOPE * (X_START + n * STEP * SPAN - STREAM_X)) * loose;
      const slid = SPARE + n + (drop * Math.sin(slant)) / pace;
      const node = Math.min(Math.max(Math.floor(slid), 0), STREAM_NODES - 2);
      const within = slid - node;
      const from = node * 3;
      const turn = mix(stream[from + 2]!, stream[from + 5]!, Math.min(Math.max(within, 0), 1));
      const away = drop * Math.cos(slant) + offset;
      const inward = away / (1 + Math.max(away, 0) * tightness);
      places[at] = mix(stream[from]!, stream[from + 3]!, within) - Math.sin(turn) * inward + shiftX;
      places[at + 1] = mix(stream[from + 1]!, stream[from + 4]!, within) + Math.cos(turn) * inward + shiftY;
      places[at + 2] = flight.nodes[at + 2]!;
      places[at + 3] = flight.nodes[at + 3]!;
      sides[at] = -Math.sin(turn - slant);
      sides[at + 1] = Math.cos(turn - slant);
      sides[at + 3] = smoothstep(0, taper, Math.min(n * STEP - trimStart, (NODES - 1 - n) * STEP - trimEnd));
    }

    const squared = smoothstep(0, SQUARED, journey);
    for (let n = 0; n < NODES; n++) {
      const at = first + n * 4;
      const left = first + Math.max(n - 1, 0) * 4;
      const right = first + Math.min(n + 1, NODES - 1) * 4;
      const alongX = places[right]! - places[left]!;
      const alongY = places[right + 1]! - places[left + 1]!;
      const distance = Math.max(Math.hypot(alongX, alongY), 1e-6);
      const sideX = mix(sides[at]!, -alongY / distance, squared);
      const sideY = mix(sides[at + 1]!, alongX / distance, squared);
      const size = Math.max(Math.hypot(sideX, sideY), 1e-6);
      sides[at] = sideX / size;
      sides[at + 1] = sideY / size;
      bends[n] = 1 / distance;
    }
    for (let n = 0; n < NODES; n++) {
      const left = first + Math.max(n - 1, 0) * 4;
      const right = first + Math.min(n + 1, NODES - 1) * 4;
      bends[n]! *= sides[left]! * sides[right + 1]! - sides[left + 1]! * sides[right]!;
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
