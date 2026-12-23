import { settings } from './controls';
import type { Orb } from './orb';

const SIZE = 80;
const BRUSH = 0.2;
const GRIP = 0.75;
const TOP_SPEED = 2.6;
const REACH = 0.55;
const GLIDE_RATE = 3.5;
const RECOVERY_RATE = 0.75;
const STILL = 0.002;

type Point = [number, number];

export class Smudge {
  readonly size = SIZE;
  awake = false;
  field = new Float32Array(SIZE * SIZE * 2);
  private next = new Float32Array(SIZE * SIZE * 2);
  private flow = new Float32Array(SIZE * SIZE * 2);
  private from: Point | undefined;
  private to: Point | undefined;

  drag(point: Point) {
    this.from ??= point;
    this.to = point;
  }

  lift() {
    this.from = this.to = undefined;
  }

  advance(step: number) {
    const { from, to } = this;
    this.from = to;
    if (from && to && (from[0] !== to[0] || from[1] !== to[1])) this.stroke(from, to, step);
    if (this.awake) this.carry(step);
  }

  private stroke([fromX, fromY]: Point, [toX, toY]: Point, step: number) {
    const { flow } = this;
    const dragX = toX - fromX;
    const dragY = toY - fromY;
    const length = Math.hypot(dragX, dragY);
    const speed = (Math.min((length / step) * GRIP, TOP_SPEED) * settings.smudge) / length;
    const speedX = dragX * speed;
    const speedY = dragY * speed;
    this.awake = true;
    for (let i = 0; i < SIZE * SIZE; i++) {
      const x = this.along(i % SIZE);
      const y = this.along(Math.floor(i / SIZE));
      const share = Math.min(Math.max(((x - fromX) * dragX + (y - fromY) * dragY) / length ** 2, 0), 1);
      const awayX = (x - fromX - dragX * share) / BRUSH;
      const awayY = (y - fromY - dragY * share) / BRUSH;
      const weight = Math.exp(-(awayX ** 2 + awayY ** 2));
      if (weight < 0.001) continue;
      const curl = 2 * (speedX * awayY - speedY * awayX);
      flow[i * 2] = flow[i * 2]! * (1 - weight) + weight * (speedX - curl * awayY);
      flow[i * 2 + 1] = flow[i * 2 + 1]! * (1 - weight) + weight * (speedY + curl * awayX);
    }
  }

  private carry(step: number) {
    const { field, flow, next } = this;
    const glide = Math.exp(-step * GLIDE_RATE);
    const kept = Math.exp(-step * RECOVERY_RATE);
    const reach = REACH * settings.smudge;
    let strongest = 0;
    for (let i = 0; i < SIZE * SIZE * 2; i += 2) {
      const moveX = flow[i]! * step;
      const moveY = flow[i + 1]! * step;
      const cell = i / 2;
      const column = Math.min(Math.max((cell % SIZE) - (moveX * SIZE) / 2, 0), SIZE - 1.001);
      const row = Math.min(Math.max(Math.floor(cell / SIZE) - (moveY * SIZE) / 2, 0), SIZE - 1.001);
      const left = Math.floor(column);
      const top = Math.floor(row);
      const x = column - left;
      const y = row - top;
      const corner = (top * SIZE + left) * 2;
      const below = corner + SIZE * 2;
      const sample = (axis: number) =>
        (field[corner + axis]! * (1 - x) + field[corner + 2 + axis]! * x) * (1 - y) + (field[below + axis]! * (1 - x) + field[below + 2 + axis]! * x) * y;
      const pulledX = (sample(0) + moveX) * kept;
      const pulledY = (sample(1) + moveY) * kept;
      const length = Math.hypot(pulledX, pulledY);
      const limit = length > reach ? reach / length : 1;
      next[i] = pulledX * limit;
      next[i + 1] = pulledY * limit;
      flow[i] = flow[i]! * glide;
      flow[i + 1] = flow[i + 1]! * glide;
      strongest = Math.max(strongest, length, Math.abs(moveX), Math.abs(moveY));
    }
    this.field = next;
    this.next = field;
    if (strongest > STILL) return;
    this.awake = false;
    this.field.fill(0);
    flow.fill(0);
  }

  private along(cell: number) {
    return ((cell + 0.5) / SIZE) * 2 - 1;
  }
}

export const bindSmudge = (section: HTMLElement, orb: Orb) => {
  const canvas = section.querySelector('canvas');
  window.addEventListener(
    'pointermove',
    ({ clientX, clientY, pointerType }) => {
      if (!canvas || pointerType !== 'mouse') return;
      const { left, top } = canvas.getBoundingClientRect();
      const x = (clientX - left - orb.middle) / orb.radius;
      const y = (clientY - top - orb.middleY) / orb.radius;
      if (Math.hypot(x, y) < 1) orb.smudge.drag([x, y]);
      else orb.smudge.lift();
    },
    { passive: true },
  );
};
