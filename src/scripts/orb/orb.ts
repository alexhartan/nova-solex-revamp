import { mix, smoothstep } from '../scene/math';
import { Dawn } from '../sunrise/dawn';

// Final size and place, and both curves, are measured from the reference video.
const FINAL_RADIUS = 0.234;
const FINAL_RADIUS_NARROW = 0.36;
const FINAL_APEX = 0.336;
const SHRINK_EASE = 1.3;
const LIFT_EASE = 1.7;

const GLOW_ZOOM = 0.55;
const PARTICLE_ZOOM = 0.5;
const WRAPPED_SPREAD = 2.6;
const WRAPPED_LEAN = 1.2;
const GLIDE_PACE = 2;
const FILL_START = 0.3;
const FILL_RATE = 1.6;

export class Orb extends Dawn {
  constructor() {
    super(GLIDE_PACE);
  }

  override get spanned() {
    return mix(super.spanned, Math.PI, this.wrap);
  }

  override advance(step: number) {
    this.fill += (smoothstep(FILL_START, 1, this.journey) - this.fill) * (1 - Math.exp(-step * FILL_RATE));
    super.advance(step);
  }

  protected override pose() {
    const { height, journey, lean, scale, width } = this;
    const startRadius = this.restingRadius;
    const startApex = this.restingApex;
    const shrunk = journey ** SHRINK_EASE;
    this.wrap = smoothstep(0, 1, journey);
    this.radius = mix(startRadius, Math.min(height * FINAL_RADIUS, width * FINAL_RADIUS_NARROW), shrunk);
    this.apex = mix(startApex, height * FINAL_APEX, 1 - (1 - journey) ** LIFT_EASE);

    const zoom = this.radius / startRadius;
    this.unit = scale * zoom ** GLOW_ZOOM;
    this.grain = zoom ** (-GLOW_ZOOM * PARTICLE_ZOOM);
    this.spread *= mix(1, WRAPPED_SPREAD, this.wrap);
    this.source = mix(this.sourceAt(lean), lean * WRAPPED_LEAN, this.wrap);
    this.hideSun();
  }
}
