import { mix } from './math';

const FOLLOW = 9;
const GLIDE = 1;
const GLIDE_SHARE = 0.55;

export class Momentum {
  hand = 0;
  private pull = 0;
  private glide = 0;

  get journey() {
    return mix(this.hand, this.glide, GLIDE_SHARE);
  }

  jumpTo(scrolled: number) {
    this.pull = this.hand = this.glide = scrolled;
  }

  follow(scrolled: number, step: number) {
    const share = 1 - Math.exp(-step * FOLLOW);
    this.pull += (scrolled - this.pull) * share;
    this.hand += (this.pull - this.hand) * share;
    this.glide += (this.hand - this.glide) * (1 - Math.exp(-step * GLIDE));
  }
}
